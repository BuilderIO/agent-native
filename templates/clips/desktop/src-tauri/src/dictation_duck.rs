//! Dim the Mac's sound while dictation is live, like Wispr Flow's "mute music
//! while dictating".
//!
//! The VPIO engine's own other-audio ducking stays off on purpose (recordings
//! must keep system audio at full level, see `native_speech.rs`), so this
//! mutes the system output instead (Core Audio, so it is immediate) when the
//! dictation shortcut goes down, and unmutes it when dictation ends. A device
//! without a mute control is lowered to a fifth of its volume instead.
//! "Lower" was first a fifth for every device, but some USB audio interfaces
//! (a Behringer UMC202HD) barely get quieter that way: mute works
//! the same on every output. The key edge mutes at once; the webview then
//! reports while the dictation is listening, so a toggle or hands-free
//! session stays quiet after the key comes up.
//!
//! Restoring only happens when the output is still the way the dim left it
//! (still muted, or still exactly the lowered volume read back after the
//! write): when the user changed it during dictation, their change wins.
//! A restore that fails is tried again before the next dictation dims
//! anything. The dim is also written to disk before it happens, so the launch
//! after a crash puts back what the crashed run left muted, under the same rule.

use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

/// The dictation shortcut is down.
static KEY_HELD: AtomicBool = AtomicBool::new(false);

/// The webview says a dictation is listening (starting or capturing).
static LISTENING: AtomicBool = AtomicBool::new(false);

/// The "Mute sound while dictating" setting.
static ENABLED: AtomicBool = AtomicBool::new(false);

static RECORD_PATH: OnceLock<PathBuf> = OnceLock::new();

const RECORD_FILE: &str = "dictation-mute.json";

/// A tap in toggle mode comes up before the webview reports that the
/// dictation it started is listening, so a key-up waits this long before it
/// can unmute.
const RELEASE_GRACE: Duration = Duration::from_millis(300);

/// A device stores its volume as a 0.0–1.0 scalar. Values we wrote and read
/// back are bit-for-bit stable, so this only absorbs float noise; one press of
/// a volume key moves it by 1/16 (0.0625), far more than this.
const SCALAR_EPSILON: f32 = 0.001;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
struct Dimmed {
    /// The output device that was dimmed. A switch to other speakers or
    /// headphones mid-dictation restores this device, not the new one. Core
    /// Audio numbers devices afresh when it restarts, so a saved record finds
    /// its device again by `uid`.
    #[serde(skip)]
    device: u32,
    uid: Option<String>,
    original: f32,
    /// The volume the device read back after the dim. A dim whose readback
    /// fails is undone at once, so this is an observed value unless
    /// `pending_undo` is set.
    dimmed_to: f32,
    /// That undo failed too: nothing observed is known, so the next restore
    /// always runs.
    pending_undo: bool,
    /// The dim muted the device (the volume was left alone): the restore
    /// unmutes it, unless the user already did.
    via_mute: bool,
    /// The restore failed, so this record outlived its dictation.
    #[serde(default)]
    restore_failed: bool,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct OutputVolume {
    pub device: u32,
    pub scalar: f32,
    pub muted: bool,
}

trait System {
    fn default_output(&mut self) -> Option<OutputVolume>;
    fn read(&mut self, device: u32) -> Option<OutputVolume>;
    fn set_mute(&mut self, device: u32, muted: bool) -> bool;
    fn set_volume(&mut self, device: u32, scalar: f32) -> bool;
    fn exists(&mut self, device: u32) -> Option<bool>;
    fn uid(&mut self, device: u32) -> Option<String>;
    fn device_for_uid(&mut self, uid: &str) -> Option<u32>;
    fn save(&mut self, record: Option<&Dimmed>);
    fn load(&mut self) -> Result<Option<Dimmed>, String>;
}

/// Holds the dimmed state and serialises every volume change.
fn slot() -> &'static Mutex<Option<Dimmed>> {
    static SLOT: OnceLock<Mutex<Option<Dimmed>>> = OnceLock::new();
    SLOT.get_or_init(|| Mutex::new(None))
}

fn wanted(enabled: bool, key_held: bool, listening: bool) -> bool {
    enabled && (key_held || listening)
}

fn refresh_enabled(app: &AppHandle) {
    ENABLED.store(
        crate::config::feature_config(app).voice_dim_audio_enabled,
        Ordering::SeqCst,
    );
}

/// Called on every edge of the dictation shortcut. Never blocks the caller
/// (it can be a hotkey callback): the volume change runs on a worker thread.
pub fn set_key_held(app: &AppHandle, held: bool) {
    KEY_HELD.store(held, Ordering::SeqCst);
    refresh_enabled(app);
    if held {
        std::thread::spawn(reconcile);
    } else {
        std::thread::spawn(|| {
            std::thread::sleep(RELEASE_GRACE);
            reconcile();
        });
    }
}

#[tauri::command]
pub fn set_dictation_listening(app: AppHandle, listening: bool) {
    LISTENING.store(listening, Ordering::SeqCst);
    refresh_enabled(&app);
    std::thread::spawn(reconcile);
}

/// The "Mute sound while dictating" setting changed: apply it right away to
/// a live session (turning it off mid-dictation restores the volume).
pub fn setting_changed(enabled: bool) {
    ENABLED.store(enabled, Ordering::SeqCst);
    std::thread::spawn(reconcile);
}

/// Put the volume back right now (app quit). Synchronous on purpose.
pub fn restore_now() {
    KEY_HELD.store(false, Ordering::SeqCst);
    LISTENING.store(false, Ordering::SeqCst);
    reconcile();
}

/// At launch, before any shortcut is live: put back what a run that crashed
/// mid-dictation left muted or lowered.
pub fn recover_after_crash(app: &AppHandle) {
    match app.path().app_data_dir() {
        Ok(dir) => {
            let _ = RECORD_PATH.set(dir.join(RECORD_FILE));
        }
        Err(err) => {
            eprintln!(
                "[clips-tray] dictation dim: no app data dir ({err}); a crash mid-dictation can't be undone at the next launch"
            );
            return;
        }
    }
    let mut dimmed = lock_slot();
    recover_with(&mut Live, &mut dimmed);
}

fn lock_slot() -> std::sync::MutexGuard<'static, Option<Dimmed>> {
    match slot().lock() {
        Ok(g) => g,
        Err(poisoned) => poisoned.into_inner(),
    }
}

fn reconcile() {
    let mut dimmed = lock_slot();
    let want = wanted(
        ENABLED.load(Ordering::SeqCst),
        KEY_HELD.load(Ordering::SeqCst),
        LISTENING.load(Ordering::SeqCst),
    );
    reconcile_with(&mut Live, want, &mut dimmed);
}

fn reconcile_with(sys: &mut impl System, want: bool, dimmed: &mut Option<Dimmed>) {
    if let Some(state) = dimmed.clone() {
        if want && !state.restore_failed {
            return;
        }
        restore(sys, dimmed, state);
        if dimmed.is_some() {
            return;
        }
    }
    if want {
        dim(sys, dimmed);
    }
}

fn recover_with(sys: &mut impl System, dimmed: &mut Option<Dimmed>) {
    let saved = match sys.load() {
        Ok(Some(saved)) => saved,
        Ok(None) => return,
        Err(err) => {
            eprintln!(
                "[clips-tray] dictation dim: could not read the saved dim ({err}); leaving the output alone"
            );
            sys.save(None);
            return;
        }
    };
    let Some(device) = saved.uid.as_deref().and_then(|uid| sys.device_for_uid(uid)) else {
        sys.save(None);
        eprintln!(
            "[clips-tray] dictation dim: the output a crashed run dimmed is not connected; leaving it"
        );
        return;
    };
    eprintln!(
        "[clips-tray] dictation dim: putting back what a crashed run dimmed (device {device})"
    );
    restore(sys, dimmed, Dimmed { device, ..saved });
}

fn dim(sys: &mut impl System, dimmed: &mut Option<Dimmed>) {
    let Some(current) = sys.default_output() else {
        return;
    };
    let Some(target) = dim_target(current) else {
        return;
    };
    let device = current.device;
    let mut record = Dimmed {
        device,
        uid: sys.uid(device),
        original: current.scalar,
        dimmed_to: current.scalar,
        pending_undo: false,
        via_mute: true,
        restore_failed: false,
    };
    sys.save(Some(&record));
    if sys.set_mute(device, true) {
        if let Some(now) = sys.read(device).filter(|now| now.muted) {
            record.dimmed_to = now.scalar;
            keep(sys, dimmed, record);
            eprintln!("[clips-tray] dictation dim: output muted (device {device})");
            return;
        }
        // The write was accepted but the device does not read back as
        // muted: undo it and lower the volume instead. When the undo
        // fails too, keep the mute on record so the end of dictation
        // (or app quit) retries the unmute instead of forgetting it.
        if !sys.set_mute(device, false) {
            record.pending_undo = true;
            keep(sys, dimmed, record);
            eprintln!(
                "[clips-tray] dictation dim: mute did not read back and could not be undone on device {device}; retrying the unmute when dictation ends"
            );
            return;
        }
    }
    record.via_mute = false;
    record.dimmed_to = target;
    sys.save(Some(&record));
    if !sys.set_volume(device, target) {
        sys.save(None);
        eprintln!(
            "[clips-tray] dictation dim: could not lower the output volume; system audio stays at its current level during this dictation"
        );
        return;
    }
    // Remember what the device actually holds now (it may snap the scalar
    // to its own steps), so the restore check can compare exactly.
    if let Some(now) = sys.read(device) {
        record.dimmed_to = now.scalar;
        keep(sys, dimmed, record);
        eprintln!(
            "[clips-tray] dictation dim: output volume {:.3} -> {:.3} (device {device})",
            current.scalar, now.scalar
        );
        return;
    }
    // Without an observed value there is no safe way to tell a later user
    // change from device rounding, so skip the dim for this dictation
    // instead of guessing.
    if sys.set_volume(device, current.scalar) {
        sys.save(None);
        eprintln!(
            "[clips-tray] dictation dim: could not read the volume back; put it back and not dimming this dictation"
        );
    } else {
        record.pending_undo = true;
        keep(sys, dimmed, record);
        eprintln!(
            "[clips-tray] dictation dim: could not read the volume back or put it back; it stays lowered until the next try"
        );
    }
}

fn restore(sys: &mut impl System, dimmed: &mut Option<Dimmed>, state: Dimmed) {
    let device = state.device;
    let now = sys.read(device);
    if !should_restore(&state, now) {
        forget(sys, dimmed);
        eprintln!(
            "[clips-tray] dictation dim: output changed since the dim, leaving it (device {device})"
        );
        return;
    }
    let restored = if state.via_mute {
        sys.set_mute(device, false)
    } else {
        sys.set_volume(device, state.original)
    };
    if restored {
        forget(sys, dimmed);
        eprintln!("[clips-tray] dictation dim: output restored (device {device})");
    } else if now.is_none() && sys.exists(device) == Some(false) {
        forget(sys, dimmed);
        eprintln!(
            "[clips-tray] dictation dim: dimmed output device {device} is gone, nothing to restore"
        );
    } else {
        keep(
            sys,
            dimmed,
            Dimmed {
                restore_failed: true,
                ..state
            },
        );
        eprintln!(
            "[clips-tray] dictation dim: could not restore device {device}; trying again before the next dictation"
        );
    }
}

fn keep(sys: &mut impl System, dimmed: &mut Option<Dimmed>, record: Dimmed) {
    sys.save(Some(&record));
    *dimmed = Some(record);
}

fn forget(sys: &mut impl System, dimmed: &mut Option<Dimmed>) {
    *dimmed = None;
    sys.save(None);
}

/// The scalar to dim to, or `None` when there is nothing to dim (muted, or
/// already silent).
pub(crate) fn dim_target(current: OutputVolume) -> Option<f32> {
    if current.muted || current.scalar <= SCALAR_EPSILON {
        return None;
    }
    Some(current.scalar / 5.0)
}

fn should_restore(state: &Dimmed, current: Option<OutputVolume>) -> bool {
    if state.pending_undo {
        return true;
    }
    match current {
        Some(now) => {
            (now.scalar - state.dimmed_to).abs() <= SCALAR_EPSILON && (now.muted || !state.via_mute)
        }
        // Could not read it: try the restore rather than leave the Mac quiet.
        None => true,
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

    fn exists(&mut self, device: u32) -> Option<bool> {
        platform::device_exists(device)
    }

    fn uid(&mut self, device: u32) -> Option<String> {
        platform::device_uid(device)
    }

    fn device_for_uid(&mut self, uid: &str) -> Option<u32> {
        platform::device_for_uid(uid)
    }

    fn save(&mut self, record: Option<&Dimmed>) {
        let Some(path) = RECORD_PATH.get() else {
            return;
        };
        let result = match record.filter(|record| record.uid.is_some()) {
            Some(record) => write_record(path, record),
            None => match std::fs::remove_file(path) {
                Err(err) if err.kind() != ErrorKind::NotFound => Err(err.to_string()),
                _ => Ok(()),
            },
        };
        if let Err(err) = result {
            eprintln!(
                "[clips-tray] dictation dim: could not update {}: {err}",
                path.display()
            );
        }
    }

    fn load(&mut self) -> Result<Option<Dimmed>, String> {
        let path = RECORD_PATH.get().ok_or("no path for the saved dim")?;
        match std::fs::read(path) {
            Ok(bytes) => serde_json::from_slice(&bytes)
                .map(Some)
                .map_err(|err| format!("{}: {err}", path.display())),
            Err(err) if err.kind() == ErrorKind::NotFound => Ok(None),
            Err(err) => Err(format!("{}: {err}", path.display())),
        }
    }
}

fn write_record(path: &Path, record: &Dimmed) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|err| err.to_string())?;
    }
    let body = serde_json::to_vec(record).map_err(|err| err.to_string())?;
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
    // kAudioHardwarePropertyDevices.
    const HARDWARE_DEVICES: u32 = fourcc(b"dev#");
    // kAudioDevicePropertyDeviceUID.
    const DEVICE_UID: u32 = fourcc(b"uid ");
    // kAudioHardwarePropertyTranslateUIDToDevice.
    const TRANSLATE_UID_TO_DEVICE: u32 = fourcc(b"uidd");
    // kAudioHardwareServiceDeviceProperty_VirtualMainVolume: the same volume
    // the menu bar slider and the volume keys move, on any channel layout.
    const VIRTUAL_MAIN_VOLUME: u32 = fourcc(b"vmvc");

    #[link(name = "CoreAudio", kind = "framework")]
    extern "C" {
        fn AudioObjectGetPropertyData(
            object: u32,
            address: *const PropertyAddress,
            qualifier_size: u32,
            qualifier: *const c_void,
            data_size: *mut u32,
            data: *mut c_void,
        ) -> i32;
        fn AudioObjectGetPropertyDataSize(
            object: u32,
            address: *const PropertyAddress,
            qualifier_size: u32,
            qualifier: *const c_void,
            data_size: *mut u32,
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

    fn is_muted(device: u32) -> bool {
        let address = PropertyAddress {
            selector: DEVICE_MUTE,
            scope: SCOPE_OUTPUT,
            element: ELEMENT_MAIN,
        };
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
        status == 0 && muted != 0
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
            muted: is_muted(device),
        })
    }

    /// Whether the device still exists, from the system's list of audio
    /// devices: an unplugged device drops out of that list, while a property
    /// read on the device itself can also fail for a transient reason. `None`
    /// when the list itself could not be read.
    pub fn device_exists(device: u32) -> Option<bool> {
        let address = PropertyAddress {
            selector: HARDWARE_DEVICES,
            scope: SCOPE_GLOBAL,
            element: ELEMENT_MAIN,
        };
        let mut size: u32 = 0;
        let status = unsafe {
            AudioObjectGetPropertyDataSize(SYSTEM_OBJECT, &address, 0, std::ptr::null(), &mut size)
        };
        if status != 0 {
            return None;
        }
        let mut ids = vec![0u32; size as usize / std::mem::size_of::<u32>()];
        let status = unsafe {
            AudioObjectGetPropertyData(
                SYSTEM_OBJECT,
                &address,
                0,
                std::ptr::null(),
                &mut size,
                ids.as_mut_ptr().cast(),
            )
        };
        if status != 0 {
            return None;
        }
        ids.truncate(size as usize / std::mem::size_of::<u32>());
        Some(ids.contains(&device))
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
        let address = PropertyAddress {
            selector: DEVICE_MUTE,
            scope: SCOPE_OUTPUT,
            element: ELEMENT_MAIN,
        };
        let value: u32 = u32::from(muted);
        let status = unsafe {
            AudioObjectSetPropertyData(
                device,
                &address,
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

    pub fn device_exists(_device: u32) -> Option<bool> {
        Some(false)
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
        refuse_volume: bool,
        blind: bool,
        saved: Option<Dimmed>,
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
                Some(d) if !self.refuse_volume => {
                    d.scalar = scalar;
                    true
                }
                _ => false,
            }
        }

        fn exists(&mut self, device: u32) -> Option<bool> {
            Some(self.devices.contains_key(&device))
        }

        fn uid(&mut self, device: u32) -> Option<String> {
            self.devices.get(&device).map(|d| d.uid.to_string())
        }

        fn device_for_uid(&mut self, uid: &str) -> Option<u32> {
            self.devices
                .iter()
                .find(|(_, d)| d.uid == uid)
                .map(|(id, _)| *id)
        }

        fn save(&mut self, record: Option<&Dimmed>) {
            self.calls.push(format!("save {}", record.is_some()));
            self.saved = record.cloned();
        }

        fn load(&mut self) -> Result<Option<Dimmed>, String> {
            Ok(self.saved.clone())
        }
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
        let state = Dimmed {
            device: 7,
            uid: None,
            original: 0.8125,
            dimmed_to: 0.1625,
            pending_undo: false,
            via_mute: false,
            restore_failed: false,
        };
        assert!(should_restore(&state, Some(out(0.1625, false))));
        assert!(
            should_restore(&state, Some(out(0.16255, false))),
            "float noise"
        );
        assert!(
            !should_restore(&state, Some(out(0.1625 + 0.0625, false))),
            "one volume-key step up"
        );
        assert!(
            !should_restore(&state, Some(out(0.1625 + 0.015625, false))),
            "one fine Option+Shift step up"
        );
        assert!(
            !should_restore(&state, Some(out(0.0, false))),
            "user turned it off"
        );
        assert!(should_restore(&state, None));
    }

    #[test]
    fn unmutes_only_when_the_output_is_still_muted_at_the_same_volume() {
        let state = Dimmed {
            device: 7,
            uid: None,
            original: 0.5,
            dimmed_to: 0.5,
            pending_undo: false,
            via_mute: true,
            restore_failed: false,
        };
        assert!(should_restore(&state, Some(out(0.5, true))));
        assert!(
            !should_restore(&state, Some(out(0.5, false))),
            "user unmuted"
        );
        assert!(
            !should_restore(&state, Some(out(0.75, true))),
            "user moved the volume"
        );
    }

    #[test]
    fn a_failed_undo_always_restores() {
        let state = Dimmed {
            device: 7,
            uid: None,
            original: 0.8125,
            dimmed_to: 0.1625,
            pending_undo: true,
            via_mute: false,
            restore_failed: false,
        };
        assert!(should_restore(&state, Some(out(0.5, false))));
        assert!(should_restore(&state, None));
    }

    #[test]
    fn keeps_a_toggle_session_muted_after_the_key_comes_up() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        let mut dimmed = None;

        reconcile_with(&mut sys, wanted(true, true, false), &mut dimmed);
        assert!(sys.muted(7), "the key going down mutes at once");
        reconcile_with(&mut sys, wanted(true, true, true), &mut dimmed);
        reconcile_with(&mut sys, wanted(true, false, true), &mut dimmed);
        assert!(sys.muted(7), "still listening after the key comes up");

        reconcile_with(&mut sys, wanted(true, true, true), &mut dimmed);
        reconcile_with(&mut sys, wanted(true, true, false), &mut dimmed);
        reconcile_with(&mut sys, wanted(true, false, false), &mut dimmed);
        assert!(!sys.muted(7), "the second press ended the session");
        assert_eq!(dimmed, None);
        assert_eq!(sys.saved, None);
    }

    #[test]
    fn leaves_the_sound_alone_when_the_setting_is_off() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        let mut dimmed = None;
        reconcile_with(&mut sys, wanted(false, true, true), &mut dimmed);
        assert!(!sys.muted(7));
        assert!(sys.calls.is_empty());
    }

    #[test]
    fn retries_a_failed_unmute_before_the_next_dictation() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5), (9, "headphones", 0.4)]);
        let mut dimmed = None;
        reconcile_with(&mut sys, true, &mut dimmed);
        sys.refuse_unmute = true;
        reconcile_with(&mut sys, false, &mut dimmed);
        assert!(sys.muted(7));
        assert!(dimmed.as_ref().is_some_and(|d| d.restore_failed));

        sys.refuse_unmute = false;
        sys.default = 9;
        reconcile_with(&mut sys, true, &mut dimmed);
        assert!(!sys.muted(7), "the failed unmute was retried");
        assert!(sys.muted(9), "the new dictation muted the current output");
        assert_eq!(dimmed.as_ref().map(|d| d.device), Some(9));

        reconcile_with(&mut sys, false, &mut dimmed);
        assert!(!sys.muted(9));
    }

    #[test]
    fn mutes_nothing_more_while_a_failed_unmute_still_fails() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5), (9, "headphones", 0.4)]);
        let mut dimmed = None;
        reconcile_with(&mut sys, true, &mut dimmed);
        sys.refuse_unmute = true;
        reconcile_with(&mut sys, false, &mut dimmed);
        sys.default = 9;
        reconcile_with(&mut sys, true, &mut dimmed);
        assert!(sys.muted(7));
        assert!(!sys.muted(9));
        assert_eq!(dimmed.as_ref().map(|d| d.device), Some(7));
    }

    #[test]
    fn keeps_a_lowered_volume_on_record_when_a_read_fails_but_the_device_is_there() {
        let mut sys = Fake::with(&[(7, "usb", 0.6)]);
        sys.blind = true;
        sys.refuse_volume = true;
        let state = Dimmed {
            device: 7,
            uid: Some("usb".into()),
            original: 0.6,
            dimmed_to: 0.12,
            pending_undo: false,
            via_mute: false,
            restore_failed: false,
        };
        let mut dimmed = Some(state.clone());
        reconcile_with(&mut sys, false, &mut dimmed);
        assert_eq!(
            dimmed,
            Some(Dimmed {
                restore_failed: true,
                ..state
            })
        );
        assert!(sys.saved.is_some());
    }

    #[test]
    fn saves_the_dim_before_muting_and_clears_it_after_the_restore() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        let mut dimmed = None;
        reconcile_with(&mut sys, true, &mut dimmed);
        assert_eq!(sys.calls.first().map(String::as_str), Some("save true"));
        assert_eq!(sys.calls.get(1).map(String::as_str), Some("mute 7 true"));
        assert_eq!(
            sys.saved.as_ref().and_then(|d| d.uid.as_deref()),
            Some("speakers")
        );

        reconcile_with(&mut sys, false, &mut dimmed);
        assert_eq!(sys.saved, None);
    }

    fn crashed_mid_dictation(sys: &mut Fake) {
        let mut dimmed = None;
        reconcile_with(sys, true, &mut dimmed);
        assert!(sys.saved.is_some());
        let speakers = sys.devices.remove(&7).expect("speakers");
        sys.devices.insert(31, speakers);
        sys.default = 31;
    }

    #[test]
    fn unmutes_at_launch_what_a_crashed_run_muted() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        crashed_mid_dictation(&mut sys);

        let mut dimmed = None;
        recover_with(&mut sys, &mut dimmed);
        assert!(!sys.muted(31), "found again by UID under its new id");
        assert_eq!(dimmed, None);
        assert_eq!(sys.saved, None);
    }

    #[test]
    fn restores_at_launch_a_volume_a_crashed_run_lowered() {
        let mut sys = Fake::with(&[(7, "hdmi", 0.5)]);
        sys.devices.get_mut(&7).expect("hdmi").has_mute = false;
        crashed_mid_dictation(&mut sys);
        assert!(!sys.muted(31));
        assert_eq!(sys.devices[&31].scalar, 0.1);

        let mut dimmed = None;
        recover_with(&mut sys, &mut dimmed);
        assert_eq!(sys.devices[&31].scalar, 0.5);
        assert_eq!(sys.saved, None);
    }

    #[test]
    fn leaves_the_output_alone_at_launch_when_the_person_changed_it_since_the_crash() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        crashed_mid_dictation(&mut sys);
        sys.devices.get_mut(&31).expect("speakers").scalar = 0.75;

        let mut dimmed = None;
        recover_with(&mut sys, &mut dimmed);
        assert!(sys.muted(31), "muted again at a volume they chose");
        assert_eq!(sys.saved, None);

        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        crashed_mid_dictation(&mut sys);
        sys.devices.get_mut(&31).expect("speakers").muted = false;
        let calls = sys.calls.len();
        recover_with(&mut sys, &mut dimmed);
        assert!(!sys.calls[calls..]
            .iter()
            .any(|call| call.starts_with("mute")));
        assert_eq!(sys.saved, None);
    }

    #[test]
    fn forgets_a_crashed_run_dim_whose_output_is_not_connected() {
        let mut sys = Fake::with(&[(7, "airpods", 0.5), (8, "speakers", 0.5)]);
        crashed_mid_dictation(&mut sys);
        sys.devices.remove(&31);

        let mut dimmed = None;
        recover_with(&mut sys, &mut dimmed);
        assert_eq!(dimmed, None);
        assert_eq!(sys.saved, None);
        assert!(!sys.muted(8));
    }

    #[test]
    fn keeps_a_failed_launch_restore_on_record_and_retries_it() {
        let mut sys = Fake::with(&[(7, "speakers", 0.5)]);
        crashed_mid_dictation(&mut sys);
        sys.refuse_unmute = true;

        let mut dimmed = None;
        recover_with(&mut sys, &mut dimmed);
        assert!(sys.muted(31));
        assert!(sys.saved.as_ref().is_some_and(|d| d.restore_failed));

        sys.refuse_unmute = false;
        reconcile_with(&mut sys, false, &mut dimmed);
        assert!(!sys.muted(31));
        assert_eq!(sys.saved, None);
    }
}
