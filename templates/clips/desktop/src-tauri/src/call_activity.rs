const BROWSER_CALL_APP_BUNDLE_IDS: &[&str] = &[
    "com.google.chrome",
    "company.thebrowser.browser",
    "com.apple.safari",
    "org.mozilla.firefox",
];

/// Chromium browsers run call audio in a helper process (bundle id
/// `<browser>.helper`, child of the browser's main process), not in the main
/// process the focused window belongs to.
#[cfg(any(target_os = "macos", test))]
fn is_browser_audio_helper(bundle_id: &str, browser_bundle_id: &str) -> bool {
    bundle_id.eq_ignore_ascii_case(&format!("{browser_bundle_id}.helper"))
}

#[cfg(any(target_os = "macos", test))]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum TargetProcess {
    Own,
    DirectChild,
}

#[cfg(any(target_os = "macos", test))]
impl TargetProcess {
    fn of(
        process_pid: i32,
        target_pid: i32,
        parent_pid: impl FnOnce(i32) -> Option<i32>,
    ) -> Option<Self> {
        if process_pid == target_pid {
            Some(Self::Own)
        } else if parent_pid(process_pid) == Some(target_pid) {
            Some(Self::DirectChild)
        } else {
            None
        }
    }

    fn bundle_matches(self, bundle_id: &str, target_bundle_id: &str) -> bool {
        match self {
            Self::Own => bundle_id_matches(bundle_id, target_bundle_id),
            Self::DirectChild => is_browser_audio_helper(bundle_id, target_bundle_id),
        }
    }
}

#[cfg(target_os = "macos")]
fn parent_pid(pid: i32) -> Option<i32> {
    let mut info: libc::proc_bsdinfo = unsafe { std::mem::zeroed() };
    let size = std::mem::size_of::<libc::proc_bsdinfo>() as i32;
    let read = unsafe {
        libc::proc_pidinfo(
            pid,
            libc::PROC_PIDTBSDINFO,
            0,
            (&mut info as *mut libc::proc_bsdinfo).cast(),
            size,
        )
    };
    (read == size).then_some(info.pbi_ppid as i32)
}

#[cfg(any(target_os = "macos", test))]
pub(crate) fn supported_browser_bundle_id(bundle_id: &str) -> Option<&'static str> {
    BROWSER_CALL_APP_BUNDLE_IDS
        .iter()
        .copied()
        .find(|candidate| candidate.eq_ignore_ascii_case(bundle_id))
}

#[cfg(target_os = "macos")]
pub(crate) fn default_call_app_bundle_ids() -> Vec<String> {
    [
        "us.zoom.xos",
        "us.zoom.ZoomClips",
        "com.microsoft.teams2",
        "com.microsoft.teams",
    ]
    .into_iter()
    .map(|bundle_id| bundle_id.to_lowercase())
    .collect()
}

pub(crate) fn bundle_id_matches(bundle_id: &str, candidate: &str) -> bool {
    let bundle_id = bundle_id.to_lowercase();
    let candidate = candidate.to_lowercase();
    let (bundle_id, candidate) = (bundle_id.as_str(), candidate.as_str());
    if bundle_id == candidate {
        return true;
    }
    if candidate == "us.zoom.xos" {
        return bundle_id.starts_with("us.zoom.");
    }
    !BROWSER_CALL_APP_BUNDLE_IDS.contains(&candidate)
        && bundle_id
            .strip_prefix(candidate)
            .map(|suffix| suffix.starts_with('.'))
            .unwrap_or(false)
}

#[cfg(target_os = "macos")]
pub(crate) fn call_app_uses_microphone(bundle_ids: &[String]) -> Option<bool> {
    call_matching_process_microphone(bundle_ids, None)
}

#[cfg(target_os = "macos")]
pub(crate) fn call_process_uses_microphone(pid: i32, bundle_id: &str) -> Option<bool> {
    call_matching_process_microphone(&[bundle_id.to_string()], Some(pid))
}

/// `AudioObjectGetPropertyData` returns `kAudioProcessPropertyBundleID` under
/// Core Foundation's Create Rule, so the wrapper takes over that retain.
#[cfg(target_os = "macos")]
unsafe fn bundle_id_from_property_ref(bundle_ref: core_foundation::string::CFStringRef) -> String {
    use core_foundation::base::TCFType;
    use core_foundation::string::CFString;

    CFString::wrap_under_create_rule(bundle_ref)
        .to_string()
        .to_lowercase()
}

#[cfg(target_os = "macos")]
fn call_matching_process_microphone(
    bundle_ids: &[String],
    expected_pid: Option<i32>,
) -> Option<bool> {
    use objc2_core_audio::{
        kAudioHardwareNoError, kAudioHardwarePropertyProcessObjectList,
        kAudioObjectPropertyElementMain, kAudioObjectPropertyScopeGlobal, kAudioObjectSystemObject,
        kAudioProcessPropertyBundleID, kAudioProcessPropertyIsRunningInput,
        kAudioProcessPropertyPID, AudioObjectGetPropertyData, AudioObjectGetPropertyDataSize,
        AudioObjectID, AudioObjectPropertyAddress,
    };
    use std::ffi::c_void;
    use std::mem::size_of;
    use std::ptr::NonNull;

    let mut list_address = AudioObjectPropertyAddress {
        mSelector: kAudioHardwarePropertyProcessObjectList,
        mScope: kAudioObjectPropertyScopeGlobal,
        mElement: kAudioObjectPropertyElementMain,
    };
    let mut data_size = 0;
    let list_status = unsafe {
        AudioObjectGetPropertyDataSize(
            kAudioObjectSystemObject as AudioObjectID,
            NonNull::from(&mut list_address),
            0,
            std::ptr::null(),
            NonNull::from(&mut data_size),
        )
    };
    if list_status != kAudioHardwareNoError {
        return None;
    }
    if data_size == 0 {
        return Some(false);
    }
    if data_size as usize % size_of::<AudioObjectID>() != 0 {
        return None;
    }

    let mut processes = vec![0 as AudioObjectID; data_size as usize / size_of::<AudioObjectID>()];
    let list_status = unsafe {
        AudioObjectGetPropertyData(
            kAudioObjectSystemObject as AudioObjectID,
            NonNull::from(&mut list_address),
            0,
            std::ptr::null(),
            NonNull::from(&mut data_size),
            NonNull::new(processes.as_mut_ptr().cast::<c_void>())?,
        )
    };
    if list_status != kAudioHardwareNoError {
        return None;
    }

    let mut unreadable_process_id = false;
    let mut unreadable_target_bundle = false;
    let mut unreadable_input = false;
    let mut matched_bundle = false;
    let mut matched_own_process = false;

    for process in processes {
        let mut target_process = None;
        if let Some(expected_pid) = expected_pid {
            let mut pid_address = AudioObjectPropertyAddress {
                mSelector: kAudioProcessPropertyPID,
                mScope: kAudioObjectPropertyScopeGlobal,
                mElement: kAudioObjectPropertyElementMain,
            };
            let mut pid: i32 = 0;
            let mut pid_size = size_of::<i32>() as u32;
            let pid_status = unsafe {
                AudioObjectGetPropertyData(
                    process,
                    NonNull::from(&mut pid_address),
                    0,
                    std::ptr::null(),
                    NonNull::from(&mut pid_size),
                    NonNull::new((&mut pid as *mut i32).cast::<c_void>())?,
                )
            };
            if pid_status != kAudioHardwareNoError {
                unreadable_process_id = true;
                continue;
            }
            target_process = TargetProcess::of(pid, expected_pid, parent_pid);
            if target_process.is_none() {
                continue;
            }
        }

        let mut bundle_address = AudioObjectPropertyAddress {
            mSelector: kAudioProcessPropertyBundleID,
            mScope: kAudioObjectPropertyScopeGlobal,
            mElement: kAudioObjectPropertyElementMain,
        };
        let mut bundle_ref: *const c_void = std::ptr::null();
        let mut bundle_size = size_of::<*const c_void>() as u32;
        let bundle_status = unsafe {
            AudioObjectGetPropertyData(
                process,
                NonNull::from(&mut bundle_address),
                0,
                std::ptr::null(),
                NonNull::from(&mut bundle_size),
                NonNull::new((&mut bundle_ref as *mut *const c_void).cast::<c_void>())?,
            )
        };
        if bundle_status != kAudioHardwareNoError || bundle_ref.is_null() {
            if expected_pid.is_some() {
                unreadable_target_bundle = true;
            }
            continue;
        }
        let bundle_id = unsafe {
            bundle_id_from_property_ref(bundle_ref as core_foundation::string::CFStringRef)
        };
        let bundle_matches = bundle_ids.iter().any(|candidate| match target_process {
            Some(target_process) => target_process.bundle_matches(&bundle_id, candidate),
            None => bundle_id_matches(&bundle_id, candidate),
        });
        if !bundle_matches {
            continue;
        }
        matched_bundle = true;
        matched_own_process |= target_process == Some(TargetProcess::Own);

        let mut input_address = AudioObjectPropertyAddress {
            mSelector: kAudioProcessPropertyIsRunningInput,
            mScope: kAudioObjectPropertyScopeGlobal,
            mElement: kAudioObjectPropertyElementMain,
        };
        let mut input_running: u32 = 0;
        let mut input_size = size_of::<u32>() as u32;
        let input_status = unsafe {
            AudioObjectGetPropertyData(
                process,
                NonNull::from(&mut input_address),
                0,
                std::ptr::null(),
                NonNull::from(&mut input_size),
                NonNull::new((&mut input_running as *mut u32).cast::<c_void>())?,
            )
        };
        if input_status != kAudioHardwareNoError {
            unreadable_input = true;
            continue;
        }
        if input_running != 0 {
            return Some(true);
        }
    }

    if expected_pid.is_some()
        && (unreadable_target_bundle
            || (unreadable_process_id && !matched_own_process)
            || (unreadable_input && matched_bundle))
    {
        return None;
    }
    if unreadable_input && matched_bundle {
        return None;
    }
    Some(false)
}

#[cfg(test)]
mod tests {
    use super::{
        bundle_id_matches, supported_browser_bundle_id, TargetProcess, BROWSER_CALL_APP_BUNDLE_IDS,
    };

    #[test]
    fn matches_native_helpers_but_only_exact_browser_processes() {
        assert!(bundle_id_matches("us.zoom.xos.helper.audio", "us.zoom.xos"));
        assert!(bundle_id_matches("us.zoom.xos", "us.zoom.xos"));
        assert!(bundle_id_matches("com.google.chrome", "com.google.chrome"));
        assert!(bundle_id_matches("com.google.chrome", "com.google.Chrome"));
        assert!(bundle_id_matches("us.zoom.cpthost", "us.zoom.XOS"));
        assert!(!bundle_id_matches(
            "com.google.chrome.helper.renderer",
            "com.google.chrome"
        ));
        assert!(!bundle_id_matches(
            "com.google.chromium",
            "com.google.chrome"
        ));
        assert!(!bundle_id_matches(
            "com.microsoft.teams2",
            "com.microsoft.teams"
        ));
    }

    #[test]
    fn zoom_in_call_helpers_match_by_bundle_prefix() {
        assert!(bundle_id_matches("us.zoom.cpthost", "us.zoom.xos"));
        assert!(bundle_id_matches("us.zoom.caphost", "us.zoom.xos"));
        assert!(bundle_id_matches("us.zoom.aomhost", "us.zoom.xos"));
        assert!(bundle_id_matches("us.zoom.airhost", "us.zoom.xos"));
        assert!(bundle_id_matches("us.zoom.zccimeetinghost", "us.zoom.xos"));
        assert!(bundle_id_matches("us.zoom.zoomclips", "us.zoom.xos"));
        assert!(!bundle_id_matches(
            "com.microsoft.teams2",
            "com.microsoft.teams"
        ));
    }

    #[test]
    fn supported_browser_bundle_ids_are_exact_and_case_insensitive() {
        for bundle_id in BROWSER_CALL_APP_BUNDLE_IDS {
            assert_eq!(
                supported_browser_bundle_id(bundle_id),
                Some(*bundle_id),
                "{bundle_id} is a supported browser"
            );
            assert!(bundle_id_matches(bundle_id, bundle_id));
            assert!(!bundle_id_matches(
                &format!("{bundle_id}.helper"),
                bundle_id
            ));
        }
        assert_eq!(
            supported_browser_bundle_id("COM.GOOGLE.CHROME"),
            Some("com.google.chrome")
        );
        assert_eq!(supported_browser_bundle_id("com.google.chromium"), None);
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn bundle_id_property_uses_create_rule_ownership() {
        use super::bundle_id_from_property_ref;
        use core_foundation::base::{CFRetain, TCFType};
        use core_foundation::string::CFString;
        use std::ffi::c_void;

        let original = CFString::new("com.Example.App");
        let raw = original.as_concrete_TypeRef();
        unsafe {
            CFRetain(raw as *const c_void);
            assert_eq!(bundle_id_from_property_ref(raw), "com.example.app");
            assert_eq!(original.retain_count(), 1);
        }
    }

    #[test]
    fn counts_the_focused_browser_and_only_its_direct_child_audio_helper() {
        let chrome = "com.google.chrome";
        let parent_pid = |pid: i32| match pid {
            200 | 300 | 500 => Some(100),
            400 => Some(200),
            600 => Some(1),
            _ => None,
        };
        let matches = |pid: i32, bundle_id: &str| {
            TargetProcess::of(pid, 100, parent_pid)
                .is_some_and(|process| process.bundle_matches(bundle_id, chrome))
        };

        assert!(matches(100, "com.google.chrome"));
        assert!(matches(200, "com.google.Chrome.helper"));
        assert!(!matches(300, "com.google.chrome.helper.renderer"));
        assert!(!matches(500, "com.google.chrome.helper.gpu"));
        assert!(!matches(400, "com.google.chrome.helper"));
        assert!(!matches(600, "com.google.chrome.helper"));
        assert!(!matches(700, "com.google.chrome.helper"));
        assert!(!matches(500, "us.zoom.xos"));
        assert!(!matches(100, "com.google.chrome.helper"));
    }
}
