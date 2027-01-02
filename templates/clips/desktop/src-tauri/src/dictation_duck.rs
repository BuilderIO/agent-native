//! Dim the Mac's sound while dictation is live, like Wispr Flow's "mute music
//! while dictating".
//!
//! The VPIO engine's own other-audio ducking stays off on purpose (recordings
//! must keep system audio at full level, see `native_speech.rs`), so this
//! mutes the system output instead (Core Audio, so it is immediate) while the
//! webview reports that a dictation is listening, and unmutes it when the
//! dictation stops listening. A device without a mute control is lowered to a
//! fifth of its volume instead. "Lower" was first a fifth for every device,
//! but some USB audio interfaces (a Behringer UMC202HD) barely get quieter
//! that way: mute works the same on every output. The webview's report is the
//! only input because the webview alone knows whether a shortcut press started
//! a dictation, and whether a toggle or hands-free session is still going after
//! the key comes up.
//!
//! Restoring only happens when the output is still the way the dim left it
//! (still muted, or still exactly the lowered volume read back after the
//! write): when the user changed it during dictation, their change wins. An
//! output that can't be read is never written to. Each dim is written to disk
//! before it happens, keyed by the device's UID, and kept until its restore is
//! confirmed: a restore that fails, or whose device is unplugged, is tried
//! again before the next dictation and at the next launch, so the launch after
//! a crash puts back what the crashed run left muted, under the same rule.

use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, OnceLock};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, Webview};

static INPUTS: Mutex<Inputs> = Mutex::new(Inputs {
    enabled: false,
    listening: None,
    quitting: false,
});

/// Every dim not yet confirmed restored; every volume change holds this lock.
static OUTPUTS: Mutex<Option<Outputs>> = Mutex::new(None);

#[derive(Default)]
struct Outputs {
    records: Vec<Dimmed>,
    overrides: Vec<String>,
}

static RECORD_PATH: OnceLock<PathBuf> = OnceLock::new();

const RECORD_FILE: &str = "dictation-mute.json";

/// A device stores its volume as a 0.0–1.0 scalar. Values we wrote and read
/// back are bit-for-bit stable, so this only absorbs float noise; one press of
/// a volume key moves it by 1/16 (0.0625), far more than this.
const SCALAR_EPSILON: f32 = 0.001;

#[derive(Debug, Default)]
struct Inputs {
    /// The "Mute sound while dictating" setting.
    enabled: bool,
    /// The webview whose dictation is listening (starting or capturing).
    listening: Option<String>,
    quitting: bool,
}

impl Inputs {
    fn wanted(&self) -> bool {
        self.enabled && self.listening.is_some() && !self.quitting
    }

    fn listen(&mut self, webview: &str, listening: bool) {
        self.listening = listening.then(|| webview.to_string());
    }

    /// A page load drops the page that reported listening without letting it
    /// report the end. True when that ended the listening.
    fn page_loading(&mut self, webview: &str) -> bool {
        if self.listening.as_deref() != Some(webview) {
            return false;
        }
        self.listening = None;
        true
    }

    fn quit(&mut self) {
        self.quitting = true;
        self.listening = None;
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
struct Dimmed {
    /// The device `uid` names right now. Core Audio numbers devices afresh
    /// when it restarts, and can hand a gone device's number to another one,
    /// so this is looked up again by `uid` before every restore.
    #[serde(skip)]
    device: u32,
    uid: String,
    original: f32,
    dimmed_to: f32,
    /// The dim muted the device (the volume was left alone): the restore
    /// unmutes it, unless the user already did.
    via_mute: bool,
    /// The restore failed, so this record outlived its dictation.
    #[serde(default)]
    restore_failed: bool,
}

#[derive(Debug, Clone, Copy, PartialEq)]
struct OutputVolume {
    device: u32,
    scalar: f32,
    muted: bool,
}

trait System {
    fn default_output(&mut self) -> Option<OutputVolume>;
    fn read(&mut self, device: u32) -> Option<OutputVolume>;
    fn set_mute(&mut self, device: u32, muted: bool) -> bool;
    fn set_volume(&mut self, device: u32, scalar: f32) -> bool;
    fn uid(&mut self, device: u32) -> Option<String>;
    fn device_for_uid(&mut self, uid: &str) -> Option<u32>;
    fn save(&mut self, records: &[Dimmed]) -> Result<(), String>;
    fn load(&mut self) -> Result<Vec<Dimmed>, String>;
}

fn lock<T>(mutex: &'static Mutex<T>) -> MutexGuard<'static, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// The volume change runs on a worker thread, so the webview's call returns
/// at once. Each worker reads the inputs as they are when it gets the lock,
/// so the last one to run applies the latest report.
#[tauri::command]
pub fn set_dictation_listening(webview: Webview, listening: bool) {
    lock(&INPUTS).listen(webview.label(), listening);
    std::thread::spawn(reconcile);
}

pub fn webview_gone(webview: &str) {
    if lock(&INPUTS).page_loading(webview) {
        std::thread::spawn(reconcile);
    }
}

/// The "Mute sound while dictating" setting changed: apply it right away to
/// a live session (turning it off mid-dictation restores the volume).
pub fn setting_changed(enabled: bool) {
    lock(&INPUTS).enabled = enabled;
    std::thread::spawn(reconcile);
}

/// Put the volume back right now (app quit). Synchronous on purpose, and
/// nothing mutes again after it.
pub fn restore_now() {
    lock(&INPUTS).quit();
    reconcile();
}

/// At launch, before any webview can report: read the setting, and put back
/// what a run that crashed mid-dictation left muted or lowered.
pub fn init(app: &AppHandle) {
    lock(&INPUTS).enabled = crate::config::feature_config(app).voice_dim_audio_enabled;
    match app.path().app_data_dir() {
        Ok(dir) => {
            let _ = RECORD_PATH.set(dir.join(RECORD_FILE));
        }
        Err(err) => {
            eprintln!(
                "[clips-tray] dictation dim: no app data dir ({err}); the sound won't be muted while dictating"
            );
            return;
        }
    }
    reconcile();
    #[cfg(target_os = "macos")]
    platform::watch_outputs();
}

fn reconcile() {
    let mut outputs = lock(&OUTPUTS);
    let want = lock(&INPUTS).wanted();
    if let Some(active) = outputs.as_mut() {
        reconcile_with(&mut Live, want, active);
    } else {
        let mut saved = Outputs::default();
        if recover_with(&mut Live, &mut saved) {
            if want {
                reconcile_with(&mut Live, true, &mut saved);
            }
            *outputs = Some(saved);
        }
    }
}

fn reconcile_with(sys: &mut impl System, want: bool, outputs: &mut Outputs) {
    let Outputs { records, overrides } = outputs;
    let output = if want { sys.default_output() } else { None };
    let mut restored_any = false;
    let mut stuck = false;
    let mut covered = false;
    let mut kept = Vec::new();
    for mut record in std::mem::take(records) {
        let Some(device) = sys.device_for_uid(&record.uid) else {
            if !want {
                record.restore_failed = true;
            }
            kept.push(record);
            continue;
        };
        let record = Dimmed { device, ..record };
        if want && !record.restore_failed && output.is_none_or(|now| now.device == device) {
            covered = true;
            kept.push(record);
            continue;
        }
        restored_any = true;
        if let Some(failed) = restore(sys, record, overrides) {
            stuck = true;
            kept.push(failed);
        }
    }
    *records = kept;
    if !want {
        overrides.clear();
    }
    let dim_now = if !want || stuck || covered {
        None
    } else if restored_any {
        sys.default_output()
    } else {
        output
    };
    if let Some(current) = dim_now {
        if let Some(record) = dim(sys, records, overrides, current) {
            records.push(record);
        }
    }
    if restored_any || dim_now.is_some() {
        save_logged(sys, records);
    }
}

fn recover_with(sys: &mut impl System, outputs: &mut Outputs) -> bool {
    let records = &mut outputs.records;
    match sys.load() {
        Ok(saved) => *records = saved,
        Err(err) => {
            eprintln!(
                "[clips-tray] dictation dim: could not read the saved dim ({err}); leaving the output alone"
            );
            return false;
        }
    }
    if !records.is_empty() {
        eprintln!(
            "[clips-tray] dictation dim: putting back what a crashed run dimmed ({} output(s))",
            records.len()
        );
    }
    reconcile_with(sys, false, outputs);
    true
}

/// The record to keep for a dim of `current`, or `None` when it was left
/// alone. Nothing is written to the device until the dim is saved, so a
/// crash at any point leaves a record of it.
fn dim(
    sys: &mut impl System,
    records: &[Dimmed],
    overrides: &[String],
    current: OutputVolume,
) -> Option<Dimmed> {
    let target = dim_target(current)?;
    let device = current.device;
    let Some(uid) = sys.uid(device) else {
        eprintln!(
            "[clips-tray] dictation dim: output device {device} has no UID; leaving it alone"
        );
        return None;
    };
    if overrides.contains(&uid) || records.iter().any(|record| record.uid == uid) {
        return None;
    }
    let mut record = Dimmed {
        device,
        uid,
        original: current.scalar,
        dimmed_to: current.scalar,
        via_mute: true,
        restore_failed: false,
    };
    if let Err(err) = save_with(sys, records, &record) {
        eprintln!(
            "[clips-tray] dictation dim: could not save the dim ({err}); leaving the output alone"
        );
        return None;
    }
    if sys.set_mute(device, true) {
        return Some(record);
    }
    record.via_mute = false;
    record.dimmed_to = target;
    if let Err(err) = save_with(sys, records, &record) {
        eprintln!(
            "[clips-tray] dictation dim: could not save the dim ({err}); leaving the output alone"
        );
        return None;
    }
    if !sys.set_volume(device, target) {
        eprintln!(
            "[clips-tray] dictation dim: could not lower the output volume; system audio stays at its current level during this dictation"
        );
        return None;
    }
    if let Some(now) = sys.read(device) {
        if !now.muted && now.scalar < current.scalar {
            record.dimmed_to = now.scalar;
        }
    }
    Some(record)
}

/// `None` once the output is back or the user changed it; otherwise the
/// record to try again.
fn restore(sys: &mut impl System, state: Dimmed, overrides: &mut Vec<String>) -> Option<Dimmed> {
    let device = state.device;
    let Some(now) = sys.read(device) else {
        eprintln!(
            "[clips-tray] dictation dim: could not read device {device}; trying again before the next dictation"
        );
        return Some(Dimmed {
            restore_failed: true,
            ..state
        });
    };
    if !should_restore(&state, now) {
        if !state.restore_failed {
            overrides.push(state.uid);
        }
        eprintln!(
            "[clips-tray] dictation dim: output changed since the dim, leaving it (device {device})"
        );
        return None;
    }
    let written = if state.via_mute {
        sys.set_mute(device, false)
    } else {
        sys.set_volume(device, state.original)
    };
    if written
        && sys
            .read(device)
            .is_some_and(|after| is_restored(&state, after))
    {
        eprintln!("[clips-tray] dictation dim: output restored (device {device})");
        return None;
    }
    eprintln!(
        "[clips-tray] dictation dim: could not restore device {device}; trying again before the next dictation"
    );
    Some(Dimmed {
        restore_failed: true,
        ..state
    })
}

fn save_with(sys: &mut impl System, records: &[Dimmed], record: &Dimmed) -> Result<(), String> {
    let mut all = records.to_vec();
    all.push(record.clone());
    sys.save(&all)
}

fn save_logged(sys: &mut impl System, records: &[Dimmed]) {
    if let Err(err) = sys.save(records) {
        eprintln!("[clips-tray] dictation dim: could not update the saved dim: {err}");
    }
}

/// The scalar to dim to, or `None` when there is nothing to dim (muted, or
/// already silent).
fn dim_target(current: OutputVolume) -> Option<f32> {
    if current.muted || current.scalar <= SCALAR_EPSILON {
        return None;
    }
    Some(current.scalar / 5.0)
}

fn should_restore(state: &Dimmed, now: OutputVolume) -> bool {
    now.muted == state.via_mute && (now.scalar - state.dimmed_to).abs() <= SCALAR_EPSILON
}

fn is_restored(state: &Dimmed, now: OutputVolume) -> bool {
    if state.via_mute {
        !now.muted
    } else {
        (now.scalar - state.original).abs() <= SCALAR_EPSILON
    }
}

struct Live;

impl System for Live {
    fn default_output(&mut self) -> Option<OutputVolume> {
        platform::read_default_output()
    }

    fn read(&mut self, device: u32) -> Option<OutputVolume> {
        platform::read_device_volume(device)
    }

    fn set_mute(&mut self, device: u32, muted: bool) -> bool {
        platform::set_device_mute(device, muted)
    }

    fn set_volume(&mut self, device: u32, scalar: f32) -> bool {
        platform::set_device_volume(device, scalar)
    }

    fn uid(&mut self, device: u32) -> Option<String> {
        platform::device_uid(device)
    }

    fn device_for_uid(&mut self, uid: &str) -> Option<u32> {
        platform::device_for_uid(uid)
    }

    fn save(&mut self, records: &[Dimmed]) -> Result<(), String> {
        let path = RECORD_PATH.get().ok_or("no app data dir")?;
        if !records.is_empty() {
            return write_records(path, records)
                .map_err(|err| format!("{}: {err}", path.display()));
        }
        match std::fs::remove_file(path) {
            Err(err) if err.kind() != ErrorKind::NotFound => {
                Err(format!("{}: {err}", path.display()))
            }
            _ => Ok(()),
        }
    }

    fn load(&mut self) -> Result<Vec<Dimmed>, String> {
        let path = RECORD_PATH.get().ok_or("no app data dir")?;
        match std::fs::read(path) {
            Ok(bytes) => {
                serde_json::from_slice(&bytes).map_err(|err| format!("{}: {err}", path.display()))
            }
            Err(err) if err.kind() == ErrorKind::NotFound => Ok(Vec::new()),
            Err(err) => Err(format!("{}: {err}", path.display())),
        }
    }
}

fn write_records(path: &Path, records: &[Dimmed]) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|err| err.to_string())?;
    }
    let body = serde_json::to_vec(records).map_err(|err| err.to_string())?;
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, body).map_err(|err| err.to_string())?;
    std::fs::rename(&tmp, path).map_err(|err| err.to_string())
}

#[cfg(target_os = "macos")]
mod platform {
    //! Direct Core Audio calls on the default output device. An `osascript`
    //! round trip took ~0.5 s, long enough for the music to talk over the
    //! first words; these return in well under a millisecond.
    use super::OutputVolume;
    use core_foundation::base::TCFType;
    use core_foundation::string::{CFString, CFStringRef};
    use std::ffi::c_void;

    #[repr(C)]
    struct PropertyAddress {
        selector: u32,
        scope: u32,
        element: u32,
    }

    const fn fourcc(code: &[u8; 4]) -> u32 {
        u32::from_be_bytes(*code)
    }

    const SYSTEM_OBJECT: u32 = 1;
    const SCOPE_GLOBAL: u32 = fourcc(b"glob");
    const SCOPE_OUTPUT: u32 = fourcc(b"outp");
    const ELEMENT_MAIN: u32 = 0;
    const DEFAULT_OUTPUT_DEVICE: u32 = fourcc(b"dOut");
    const DEVICE_MUTE: u32 = fourcc(b"mute");
    // kAudioDevicePropertyDeviceUID.
    const DEVICE_UID: u32 = fourcc(b"uid ");
    // kAudioHardwarePropertyTranslateUIDToDevice.
    const TRANSLATE_UID_TO_DEVICE: u32 = fourcc(b"uidd");
    // kAudioHardwareServiceDeviceProperty_VirtualMainVolume: the same volume
    // the menu bar slider and the volume keys move, on any channel layout.
    const VIRTUAL_MAIN_VOLUME: u32 = fourcc(b"vmvc");

    #[link(name = "CoreAudio", kind = "framework")]
    extern "C" {
        fn AudioObjectAddPropertyListener(
            object: u32,
            address: *const PropertyAddress,
            listener: extern "C" fn(u32, u32, *const PropertyAddress, *mut c_void) -> i32,
            context: *mut c_void,
        ) -> i32;
        fn AudioObjectHasProperty(object: u32, address: *const PropertyAddress) -> u8;
        fn AudioObjectGetPropertyData(
            object: u32,
            address: *const PropertyAddress,
            qualifier_size: u32,
            qualifier: *const c_void,
            data_size: *mut u32,
            data: *mut c_void,
        ) -> i32;
        fn AudioObjectSetPropertyData(
            object: u32,
            address: *const PropertyAddress,
            qualifier_size: u32,
            qualifier: *const c_void,
            data_size: u32,
            data: *const c_void,
        ) -> i32;
    }

    #[link(name = "AudioToolbox", kind = "framework")]
    extern "C" {
        fn AudioHardwareServiceGetPropertyData(
            object: u32,
            address: *const PropertyAddress,
            qualifier_size: u32,
            qualifier: *const c_void,
            data_size: *mut u32,
            data: *mut c_void,
        ) -> i32;
        fn AudioHardwareServiceSetPropertyData(
            object: u32,
            address: *const PropertyAddress,
            qualifier_size: u32,
            qualifier: *const c_void,
            data_size: u32,
            data: *const c_void,
        ) -> i32;
    }

    pub fn watch_outputs() {
        extern "C" fn changed(_: u32, _: u32, _: *const PropertyAddress, _: *mut c_void) -> i32 {
            if let Err(err) = std::thread::Builder::new().spawn(super::reconcile) {
                eprintln!("[clips-tray] dictation dim: output change failed: {err}");
            }
            0
        }

        for selector in [DEFAULT_OUTPUT_DEVICE, fourcc(b"dev#")] {
            let address = PropertyAddress {
                selector,
                scope: SCOPE_GLOBAL,
                element: ELEMENT_MAIN,
            };
            let status = unsafe {
                AudioObjectAddPropertyListener(
                    SYSTEM_OBJECT,
                    &address,
                    changed,
                    std::ptr::null_mut(),
                )
            };
            if status != 0 {
                eprintln!("[clips-tray] dictation dim: cannot watch outputs ({status})");
            }
        }
    }

    fn default_output_device() -> Option<u32> {
        let address = PropertyAddress {
            selector: DEFAULT_OUTPUT_DEVICE,
            scope: SCOPE_GLOBAL,
            element: ELEMENT_MAIN,
        };
        let mut device: u32 = 0;
        let mut size = std::mem::size_of::<u32>() as u32;
        let status = unsafe {
            AudioObjectGetPropertyData(
                SYSTEM_OBJECT,
                &address,
                0,
                std::ptr::null(),
                &mut size,
                (&mut device as *mut u32).cast(),
            )
        };
        (status == 0 && device != 0).then_some(device)
    }

    fn volume_address() -> PropertyAddress {
        PropertyAddress {
            selector: VIRTUAL_MAIN_VOLUME,
            scope: SCOPE_OUTPUT,
            element: ELEMENT_MAIN,
        }
    }

    fn mute_address() -> PropertyAddress {
        PropertyAddress {
            selector: DEVICE_MUTE,
            scope: SCOPE_OUTPUT,
            element: ELEMENT_MAIN,
        }
    }

    /// `Some(false)` for a device with no mute control; `None` when it has
    /// one that could not be read, so a failed read never passes for unmuted.
    fn read_mute(device: u32) -> Option<bool> {
        let address = mute_address();
        if unsafe { AudioObjectHasProperty(device, &address) } == 0 {
            return Some(false);
        }
        let mut muted: u32 = 0;
        let mut size = std::mem::size_of::<u32>() as u32;
        let status = unsafe {
            AudioObjectGetPropertyData(
                device,
                &address,
                0,
                std::ptr::null(),
                &mut size,
                (&mut muted as *mut u32).cast(),
            )
        };
        (status == 0).then_some(muted != 0)
    }

    /// The default output device's volume. `None` when there is no output
    /// device or it has no volume control (some HDMI and USB outputs).
    pub fn read_default_output() -> Option<OutputVolume> {
        read_device_volume(default_output_device()?)
    }

    pub fn read_device_volume(device: u32) -> Option<OutputVolume> {
        let mut scalar: f32 = 0.0;
        let mut size = std::mem::size_of::<f32>() as u32;
        let status = unsafe {
            AudioHardwareServiceGetPropertyData(
                device,
                &volume_address(),
                0,
                std::ptr::null(),
                &mut size,
                (&mut scalar as *mut f32).cast(),
            )
        };
        if status != 0 || !scalar.is_finite() {
            return None;
        }
        Some(OutputVolume {
            device,
            scalar: scalar.clamp(0.0, 1.0),
            muted: read_mute(device)?,
        })
    }

    /// The device's persistent UID, which survives a Core Audio restart and
    /// a reboot, unlike its object id.
    pub fn device_uid(device: u32) -> Option<String> {
        let address = PropertyAddress {
            selector: DEVICE_UID,
            scope: SCOPE_GLOBAL,
            element: ELEMENT_MAIN,
        };
        let mut uid: CFStringRef = std::ptr::null();
        let mut size = std::mem::size_of::<CFStringRef>() as u32;
        let status = unsafe {
            AudioObjectGetPropertyData(
                device,
                &address,
                0,
                std::ptr::null(),
                &mut size,
                (&mut uid as *mut CFStringRef).cast(),
            )
        };
        if status != 0 || uid.is_null() {
            return None;
        }
        // The caller owns the string Core Audio returns.
        Some(unsafe { CFString::wrap_under_create_rule(uid) }.to_string())
    }

    /// The device that has this UID now, or `None` when it isn't connected.
    pub fn device_for_uid(uid: &str) -> Option<u32> {
        let address = PropertyAddress {
            selector: TRANSLATE_UID_TO_DEVICE,
            scope: SCOPE_GLOBAL,
            element: ELEMENT_MAIN,
        };
        let uid = CFString::new(uid);
        let qualifier: CFStringRef = uid.as_concrete_TypeRef();
        let mut device: u32 = 0;
        let mut size = std::mem::size_of::<u32>() as u32;
        let status = unsafe {
            AudioObjectGetPropertyData(
                SYSTEM_OBJECT,
                &address,
                std::mem::size_of::<CFStringRef>() as u32,
                (&qualifier as *const CFStringRef).cast(),
                &mut size,
                (&mut device as *mut u32).cast(),
            )
        };
        (status == 0 && device != 0).then_some(device)
    }

    /// Mute or unmute the device's main output. False when the device has no
    /// mute control or refused the write.
    pub fn set_device_mute(device: u32, muted: bool) -> bool {
        let value: u32 = u32::from(muted);
        let status = unsafe {
            AudioObjectSetPropertyData(
                device,
                &mute_address(),
                0,
                std::ptr::null(),
                std::mem::size_of::<u32>() as u32,
                (&value as *const u32).cast(),
            )
        };
        status == 0
    }

    pub fn set_device_volume(device: u32, scalar: f32) -> bool {
        let scalar = scalar.clamp(0.0, 1.0);
        let status = unsafe {
            AudioHardwareServiceSetPropertyData(
                device,
                &volume_address(),
                0,
                std::ptr::null(),
                std::mem::size_of::<f32>() as u32,
                (&scalar as *const f32).cast(),
            )
        };
        status == 0
    }
}

#[cfg(not(target_os = "macos"))]
mod platform {
    use super::OutputVolume;

    pub fn read_default_output() -> Option<OutputVolume> {
        None
    }

    pub fn read_device_volume(_device: u32) -> Option<OutputVolume> {
        None
    }

    pub fn set_device_volume(_device: u32, _scalar: f32) -> bool {
        false
    }

    pub fn set_device_mute(_device: u32, _muted: bool) -> bool {
        false
    }

    pub fn device_uid(_device: u32) -> Option<String> {
        None
    }

    pub fn device_for_uid(_uid: &str) -> Option<u32> {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn out(scalar: f32, muted: bool) -> OutputVolume {
        OutputVolume {
            device: 7,
            scalar,
            muted,
        }
    }

    fn record(original: f32, dimmed_to: f32, via_mute: bool) -> Dimmed {
        Dimmed {
            device: 7,
            uid: "speakers".into(),
            original,
            dimmed_to,
            via_mute,
            restore_failed: false,
        }
    }

    #[derive(Debug, Clone)]
    struct Device {
        uid: &'static str,
        scalar: f32,
        muted: bool,
        has_mute: bool,
    }

    #[derive(Default)]
    struct Fake {
        devices: HashMap<u32, Device>,
        default: u32,
        refuse_unmute: bool,
        ignore_unmute: bool,
        refuse_load: bool,
        lose_volume_readback: bool,
        delay_volume: bool,
        pending_volume: Option<f32>,
        refuse_save: bool,
        blind: bool,
        saved: Vec<Dimmed>,
        calls: Vec<String>,
    }

    impl Fake {
        fn with(devices: &[(u32, &'static str, f32)]) -> Self {
            let mut fake = Fake::default();
            for &(id, uid, scalar) in devices {
                fake.devices.insert(
                    id,
                    Device {
                        uid,
                        scalar,
                        muted: false,
                        has_mute: true,
                    },
                );
            }
            fake.default = devices[0].0;
            fake
        }

        fn muted(&self, device: u32) -> bool {
            self.devices[&device].muted
        }

        fn writes(&self) -> usize {
            self.calls
                .iter()
                .filter(|call| !call.starts_with("save"))
                .count()
        }

        /// Core Audio restarted: every device has a new number.
        fn renumber(&mut self, moves: &[(u32, u32)]) {
            let mut devices = HashMap::new();
            for &(from, to) in moves {
                devices.insert(to, self.devices.remove(&from).expect("device"));
            }
            self.devices = devices;
        }
    }

    impl System for Fake {
        fn default_output(&mut self) -> Option<OutputVolume> {
            self.read(self.default)
        }

        fn read(&mut self, device: u32) -> Option<OutputVolume> {
            if self.blind {
                return None;
            }
            self.devices.get(&device).map(|d| OutputVolume {
                device,
                scalar: d.scalar,
                muted: d.muted,
            })
        }

        fn set_mute(&mut self, device: u32, muted: bool) -> bool {
            self.calls.push(format!("mute {device} {muted}"));
            if !muted && self.refuse_unmute {
                return false;
            }
            if !muted && self.ignore_unmute {
                return true;
            }
            match self.devices.get_mut(&device) {
                Some(d) if d.has_mute => {
                    d.muted = muted;
                    true
                }
                _ => false,
            }
        }

        fn set_volume(&mut self, device: u32, scalar: f32) -> bool {
            self.calls.push(format!("volume {device} {scalar}"));
            match self.devices.get_mut(&device) {
                Some(d) => {
                    if self.delay_volume {
                        self.pending_volume = Some(scalar);
                    } else {
                        d.scalar = scalar;
                    }
                    self.blind = self.lose_volume_readback;
                    true
                }
                _ => false,
            }
        }

        fn uid(&mut self, device: u32) -> Option<String> {
            self.devices
                .get(&device)
                .map(|d| d.uid.to_string())
                .filter(|uid| !uid.is_empty())
        }

        fn device_for_uid(&mut self, uid: &str) -> Option<u32> {
            self.devices
                .iter()
                .find(|(_, d)| d.uid == uid)
                .map(|(id, _)| *id)
        }

        fn save(&mut self, records: &[Dimmed]) -> Result<(), String> {
            self.calls.push(format!("save {}", records.len()));
            if self.refuse_save {
                return Err("disk full".into());
            }
            self.saved = records.to_vec();
            Ok(())
        }

        fn load(&mut self) -> Result<Vec<Dimmed>, String> {
            if self.refuse_load {
                return Err("read failed".into());
            }
            Ok(self.saved.clone())
        }
    }

    fn uids(records: &[Dimmed]) -> Vec<&str> {
        records.iter().map(|d| d.uid.as_str()).collect()
    }

    #[test]
    fn dims_to_a_fifth_and_skips_muted_or_silent_output() {
        assert_eq!(dim_target(out(0.5, false)), Some(0.1));
        assert_eq!(dim_target(out(1.0, false)), Some(0.2));
        assert_eq!(dim_target(out(0.8125, false)), Some(0.1625));
        assert_eq!(dim_target(out(0.0, false)), None);
        assert_eq!(dim_target(out(0.6, true)), None);
    }

    #[test]
    fn restores_only_when_the_user_did_not_change_the_volume() {
        let state = record(0.8125, 0.1625, false);
        assert!(should_restore(&state, out(0.1625, false)));
        assert!(!should_restore(&state, out(0.1625, true)), "user muted");
        assert!(should_restore(&state, out(0.16255, false)), "float noise");
        assert!(
            !should_restore(&state, out(0.1625 + 0.0625, false)),
            "one volume-key step up"
        );
        assert!(
            !should_restore(&state, out(0.1625 + 0.015625, false)),
            "one fine Option+Shift step up"
        );
        assert!(
            !should_restore(&state, out(0.0, false)),
            "user turned it off"
        );
    }

    #[test]
    fn unmutes_only_when_the_output_is_still_muted_at_the_same_volume() {
        let state = record(0.5, 0.5, true);
        assert!(should_restore(&state, out(0.5, true)));
        assert!(!should_restore(&state, out(0.5, false)), "user unmuted");
        assert!(
            !should_restore(&state, out(0.75, true)),
            "user moved the volume"
        );
    }

    #[test]
    fn a_missing_readback_does_not_override_a_later_volume_change() {
        let mut sys = Fake::with(&[(7, "hdmi", 0.5)]);
        sys.devices.get_mut(&7).expect("hdmi").has_mute = false;
        sys.lose_volume_readback = true;
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        assert_eq!(sys.devices[&7].scalar, 0.1);
        sys.blind = false;
        sys.devices.get_mut(&7).expect("hdmi").scalar = 0.7;
        reconcile_with(&mut sys, false, &mut outputs);
        assert_eq!(sys.devices[&7].scalar, 0.7);
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn mutes_only_while_the_webview_reports_listening() {
        let mut inputs = Inputs {
            enabled: true,
            ..Inputs::default()
        };
        assert!(!inputs.wanted());
        inputs.listen("popover", true);
        assert!(inputs.wanted());
        inputs.listen("popover", false);
        assert!(!inputs.wanted());

        inputs.enabled = false;
        inputs.listen("popover", true);
        assert!(!inputs.wanted(), "the setting is off");
    }

    #[test]
    fn ends_the_mute_when_the_reporting_webview_reloads() {
        let mut inputs = Inputs {
            enabled: true,
            ..Inputs::default()
        };
        inputs.listen("popover", true);
        assert!(!inputs.page_loading("toolbar"));
        assert!(inputs.wanted(), "another window loading changes nothing");
        assert!(inputs.page_loading("popover"));
        assert!(!inputs.wanted());
    }

    #[test]
    fn mutes_nothing_again_once_the_app_is_quitting() {
        let mut inputs = Inputs {
            enabled: true,
            ..Inputs::default()
        };
        inputs.listen("popover", true);
        inputs.quit();
        assert!(!inputs.wanted());
        inputs.listen("popover", true);
        assert!(!inputs.wanted(), "a late report after quit");
    }

    #[test]
    fn leaves_the_sound_alone_when_not_wanted() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, false, &mut outputs);
        assert!(!sys.muted(7));
        assert!(sys.calls.is_empty());
    }

    #[test]
    fn retries_a_failed_unmute_before_the_next_dictation() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5), (9, "headphones", 0.4)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        sys.refuse_unmute = true;
        reconcile_with(&mut sys, false, &mut outputs);
        assert!(sys.muted(7));
        assert!(outputs.records.iter().all(|d| d.restore_failed));

        sys.refuse_unmute = false;
        sys.default = 9;
        reconcile_with(&mut sys, true, &mut outputs);
        assert!(!sys.muted(7), "the failed unmute was retried");
        assert!(sys.muted(9), "the new dictation muted the current output");
        assert_eq!(uids(&outputs.records), ["headphones"]);

        reconcile_with(&mut sys, false, &mut outputs);
        assert!(!sys.muted(9));
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn a_successful_retry_on_the_same_output_still_mutes_the_next_dictation() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        sys.refuse_unmute = true;
        reconcile_with(&mut sys, false, &mut outputs);
        sys.refuse_unmute = false;
        reconcile_with(&mut sys, true, &mut outputs);
        assert!(sys.muted(7));
        reconcile_with(&mut sys, false, &mut outputs);
        assert!(!sys.muted(7));
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn mutes_nothing_more_while_a_failed_unmute_still_fails() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5), (9, "headphones", 0.4)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        sys.refuse_unmute = true;
        reconcile_with(&mut sys, false, &mut outputs);
        sys.default = 9;
        reconcile_with(&mut sys, true, &mut outputs);
        assert!(sys.muted(7));
        assert!(!sys.muted(9));
        assert_eq!(uids(&outputs.records), ["speakers"]);
    }

    #[test]
    fn never_writes_to_an_output_it_cannot_read() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        sys.blind = true;
        let writes = sys.writes();
        reconcile_with(&mut sys, false, &mut outputs);
        assert_eq!(sys.writes(), writes, "no write without a read");
        assert!(sys.muted(7));
        assert!(sys.saved.iter().all(|d| d.restore_failed));

        sys.blind = false;
        reconcile_with(&mut sys, false, &mut outputs);
        assert!(!sys.muted(7));
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn keeps_the_record_until_the_unmute_reads_back() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        sys.ignore_unmute = true;
        reconcile_with(&mut sys, false, &mut outputs);
        assert!(sys.muted(7));
        assert_eq!(uids(&sys.saved), ["speakers"]);

        sys.ignore_unmute = false;
        reconcile_with(&mut sys, false, &mut outputs);
        assert!(!sys.muted(7));
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn saves_the_dim_before_muting_and_clears_it_after_the_restore() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        assert_eq!(sys.calls.first().map(String::as_str), Some("save 1"));
        assert_eq!(sys.calls.get(1).map(String::as_str), Some("mute 7 true"));
        assert_eq!(uids(&sys.saved), ["speakers"]);

        reconcile_with(&mut sys, false, &mut outputs);
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn leaves_the_output_alone_when_the_dim_cannot_be_saved() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        sys.refuse_save = true;
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        assert_eq!(sys.writes(), 0);
        assert_eq!(outputs.records, []);

        let mut sys = Fake::with(&[(7, "", 0.5)]);
        reconcile_with(&mut sys, true, &mut outputs);
        assert_eq!(
            sys.writes(),
            0,
            "a device without a UID can't be found again"
        );
        assert_eq!(outputs.records, []);
    }

    #[test]
    fn finds_the_device_again_by_uid_after_core_audio_renumbers_them() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5), (8, "usb", 0.5)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        sys.renumber(&[(7, 31), (8, 7)]);
        sys.devices.get_mut(&7).expect("usb").muted = true;

        reconcile_with(&mut sys, false, &mut outputs);
        assert!(!sys.muted(31), "the speakers, under their new number");
        assert!(sys.muted(7), "the device that took their old number");
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn follows_output_changes_without_muting_a_manual_override_again() {
        let mut sys = Fake::with(&[(7, "airpods", 0.5), (8, "speakers", 0.6)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        sys.devices.get_mut(&7).expect("airpods").muted = false;
        sys.default = 8;
        reconcile_with(&mut sys, true, &mut outputs);
        assert!(sys.muted(8));
        sys.default = 7;
        reconcile_with(&mut sys, true, &mut outputs);
        assert!(!sys.muted(8));
        assert!(!sys.muted(7));
        reconcile_with(&mut sys, false, &mut outputs);
        reconcile_with(&mut sys, true, &mut outputs);
        assert!(sys.muted(7));
    }

    #[test]
    fn keeps_an_unplugged_output_on_record_and_restores_it_when_it_returns() {
        let mut sys = Fake::with(&[(7, "airpods", 0.5), (8, "speakers", 0.6)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        let airpods = sys.devices.remove(&7).expect("airpods");
        sys.default = 8;
        reconcile_with(&mut sys, true, &mut outputs);
        assert!(sys.muted(8));
        reconcile_with(&mut sys, false, &mut outputs);
        assert_eq!(uids(&sys.saved), ["airpods"]);

        reconcile_with(&mut sys, true, &mut outputs);
        assert!(
            sys.muted(8),
            "the unplugged output doesn't hold up the next dictation"
        );
        reconcile_with(&mut sys, false, &mut outputs);
        assert!(!sys.muted(8));
        assert_eq!(uids(&sys.saved), ["airpods"]);

        sys.devices.insert(40, airpods);
        reconcile_with(&mut sys, false, &mut outputs);
        assert!(!sys.muted(40), "unmuted once it's back");
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn mutes_an_unplugged_output_that_comes_back_unmuted() {
        let mut sys = Fake::with(&[(7, "airpods", 0.5), (8, "speakers", 0.6)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        let mut airpods = sys.devices.remove(&7).expect("airpods");
        sys.default = 8;
        reconcile_with(&mut sys, false, &mut outputs);

        airpods.muted = false;
        sys.devices.insert(40, airpods);
        sys.default = 40;
        reconcile_with(&mut sys, true, &mut outputs);
        assert!(sys.muted(40));
        reconcile_with(&mut sys, false, &mut outputs);
        assert!(!sys.muted(40));
        assert_eq!(sys.saved, []);
    }

    fn crashed_mid_dictation(sys: &mut Fake) {
        let mut outputs = Outputs::default();
        reconcile_with(sys, true, &mut outputs);
        assert!(!sys.saved.is_empty());
        sys.renumber(&[(7, 31)]);
        sys.default = 31;
    }

    #[test]
    fn unmutes_at_launch_what_a_crashed_run_muted() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        crashed_mid_dictation(&mut sys);

        let mut outputs = Outputs::default();
        recover_with(&mut sys, &mut outputs);
        assert!(!sys.muted(31), "found again by UID under its new id");
        assert_eq!(outputs.records, []);
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn restores_a_delayed_volume_write_after_a_crash() {
        let mut sys = Fake::with(&[(7, "hdmi", 0.5)]);
        sys.devices.get_mut(&7).expect("hdmi").has_mute = false;
        sys.delay_volume = true;
        crashed_mid_dictation(&mut sys);
        sys.delay_volume = false;
        let target = sys.pending_volume.take().expect("delayed write");
        sys.devices.get_mut(&31).expect("hdmi").scalar = target;
        recover_with(&mut sys, &mut Outputs::default());
        assert_eq!(sys.devices[&31].scalar, 0.5);
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn restores_at_launch_a_volume_a_crashed_run_lowered() {
        let mut sys = Fake::with(&[(7, "hdmi", 0.5)]);
        sys.devices.get_mut(&7).expect("hdmi").has_mute = false;
        crashed_mid_dictation(&mut sys);
        assert!(!sys.muted(31));
        assert_eq!(sys.devices[&31].scalar, 0.1);

        let mut outputs = Outputs::default();
        recover_with(&mut sys, &mut outputs);
        assert_eq!(sys.devices[&31].scalar, 0.5);
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn leaves_the_output_alone_at_launch_when_the_person_changed_it_since_the_crash() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        crashed_mid_dictation(&mut sys);
        sys.devices.get_mut(&31).expect("speakers").scalar = 0.75;

        let mut outputs = Outputs::default();
        recover_with(&mut sys, &mut outputs);
        assert!(sys.muted(31), "muted again at a volume they chose");
        assert_eq!(sys.saved, []);

        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        crashed_mid_dictation(&mut sys);
        sys.devices.get_mut(&31).expect("speakers").muted = false;
        let calls = sys.calls.len();
        recover_with(&mut sys, &mut outputs);
        assert!(!sys.calls[calls..]
            .iter()
            .any(|call| call.starts_with("mute")));
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn keeps_at_launch_a_crashed_run_dim_whose_output_is_not_connected() {
        let mut sys = Fake::with(&[(7, "airpods", 0.5), (8, "speakers", 0.5)]);
        let mut outputs = Outputs::default();
        reconcile_with(&mut sys, true, &mut outputs);
        sys.devices.remove(&7);

        let mut outputs = Outputs::default();
        recover_with(&mut sys, &mut outputs);
        assert_eq!(uids(&outputs.records), ["airpods"]);
        assert_eq!(uids(&sys.saved), ["airpods"]);
        assert!(!sys.muted(8));
    }

    #[test]
    fn a_failed_read_preserves_the_crash_record_for_recovery() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        crashed_mid_dictation(&mut sys);
        sys.refuse_load = true;
        let mut outputs = Outputs::default();
        recover_with(&mut sys, &mut outputs);
        assert_eq!(uids(&sys.saved), ["speakers"]);
        sys.refuse_load = false;
        recover_with(&mut sys, &mut outputs);
        assert!(!sys.muted(31));
        assert_eq!(sys.saved, []);
    }

    #[test]
    fn keeps_a_failed_launch_restore_on_record_and_retries_it() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        crashed_mid_dictation(&mut sys);
        sys.refuse_unmute = true;

        let mut outputs = Outputs::default();
        recover_with(&mut sys, &mut outputs);
        assert!(sys.muted(31));
        assert!(sys.saved.iter().all(|d| d.restore_failed));

        sys.refuse_unmute = false;
        reconcile_with(&mut sys, false, &mut outputs);
        assert!(!sys.muted(31));
        assert_eq!(sys.saved, []);
    }
}
