# Deploy directly from GitHub through Google Admin Console

Use **Add Chrome app or extension by ID → From a custom URL**. The package and update manifest are hosted publicly on GitHub. There is no Chrome Web Store submission, developer account, review, screenshot, or manual packaging step for this deployment.

Existing installations retain the same extension ID, custom update URL, and `MaxTabs` policy. Version 1.2.0 restricts enforcement to verified managed ChromeOS devices. It adds `enterprise.deviceAttributes` for an in-memory enrollment/affiliation check. Windows, macOS, Linux, personal/unmanaged Chromebooks, and unverified ChromeOS sessions stay inactive. Existing HSD branding, per-user-session notices, and saved district limits are retained.

The extension remains inert on an ineligible device even if the user account receives this installation policy or `MaxTabs` settings. The device directory ID used to verify enrollment is not saved, displayed, logged, or sent anywhere. If verification fails, no tab limit is applied; the diagnostic popup states that it is inactive. [Chrome documents the enrollment/affiliation API here](https://developer.chrome.com/docs/extensions/reference/api/enterprise/deviceAttributes?hl=en).

## Values to paste

**Extension ID**

```text
mcolokmcdjehkkkjnhoanhndgkcackaf
```

**Custom update URL**

```text
https://raw.githubusercontent.com/jcygan-HSD5/TabLimitExt/main/deployment/updates.xml
```

**Installation policy:** Force install, or Force install + pin to browser toolbar.

**Policy for extensions**

```json
{
  "MaxTabs": {
    "Value": 10
  }
}
```

Change `10` to the desired positive integer. The JSON is also available in `policy/google-admin.json` and in the GitHub release assets. The badge shows the configured limit. All Chrome windows in a profile share that limit; pinned and grouped tabs count.

## Admin Console steps

1. Open **Devices → Chrome → Apps & extensions → Users & browsers** in [Google Admin Console](https://admin.google.com). Some accounts show **Chrome browser → Apps & extensions**.
2. Select the user OU or group you want to manage. Start with a pilot OU.
3. Click **+ → Add Chrome app or extension by ID**.
4. Enter the extension ID above, choose **From a custom URL**, paste the custom update URL above, and save.
5. Set **Installation policy → Force install** or **Force install + pin to browser toolbar**. Select the option that prevents users from disabling it.
6. Open the extension's settings, paste the JSON above into **Policy for extensions**, and save/override for the selected OU.

Use the XML update URL in the custom URL field. It describes the extension ID, version, and downloadable package; the GitHub repository page and ZIP downloads are not the update endpoint.

Google documents adding an extension by ID with a custom URL in its [app and extension configuration guide](https://support.google.com/chrome/a/answer/6177447?hl=en), and self-hosted update settings in its [extension update guide](https://support.google.com/chrome/a/answer/11190170?hl=en).

## Check a pilot Chromebook

1. Sign in as an affiliated school user in the selected OU on an enrolled district Chromebook. At `chrome://policy`, click **Reload policies** and confirm this extension's `MaxTabs` value has no policy error. At `chrome://extensions`, confirm **HSD Tab Limit** version **1.2.0** is installed.
2. Start below the configured tab limit. Open tabs across multiple windows up to the limit; further new tabs should close. Close one tab and confirm one replacement can stay open.
3. Click **HSD Tab Limit** in Chrome’s extensions menu (puzzle-piece icon) or its pinned toolbar icon. Confirm the read-only popup shows **Device scope: Managed ChromeOS**, current tabs, district limit, policy source, and version. If scope is inactive, check policy force-installation, device enrollment, user affiliation, and permission restrictions before expanding the rollout.
4. On the first blocked new-tab attempt, confirm one silent district performance notice appears. Repeated attempts and background-worker wakes should not create another notice during that user session. Sign out/in on a Chromebook, or fully restart Chrome, and confirm the first blocked attempt in that new session can show one new notice. Closing/reopening only a window or changing GoGuardian classes/Scenes does not reset the notice. If the OS or Chrome has disabled notifications, enforcement still works.
5. Change the policy number, save, and refresh policies. Verify the badge and new-tab behavior change.
6. On Windows/macOS/Linux or a personal Chromebook where the extension is installed, confirm **Device scope: Inactive**, **District limit: Not applied**, no tab closures, and no district limit notices. A school-account sign-in alone must not activate it.

Existing tabs remain when the extension is installed or the limit is lowered; new tabs close until the count is below the limit. Excess tabs may briefly appear before closing. Verify your organization's Incognito/guest session settings so the intended browsing sessions are covered. The cap applies per Chrome profile.

During managed-policy outages, the extension restores the last valid district limit from local storage. The popup labels this as saved policy. Deliberate policy removal or invalid policy on a successful read clears that fallback and uses 10.

The automated suite and package/update checks are run before publishing. Managed Chromebook installation and policy delivery still require the pilot above; preparing the release does not change your tenant.

## Files and future updates

The [v1.2.0 release](https://github.com/jcygan-HSD5/TabLimitExt/releases/tag/v1.2.0) contains the installable package, source ZIP, managed policy, and a handoff kit. You only need the ID, update URL, and policy JSON above for Admin Console.

`deployment/updates.xml` is the stable update endpoint. Future versions use the same extension ID and URL; increasing the manifest version, packaging with the same local key, uploading the new release, and updating the XML allows Chrome to receive updates. No Admin Console entry change is needed.

The packaging key is retained locally at `.signing/tab-limit.pem` and excluded from Git and all release artifacts. Keep a private backup of it for future updates. A restricted IT-only Google Drive folder is suitable; do not grant students/public access or enable anyone-with-the-link sharing. The public `key` field in the extension manifest is the public identity key, not this private `.pem` file. `npm run package` uses Chrome's packager automatically; you do not need to perform a signing step in Chrome or obtain a certificate. Developers on another build machine can set `TAB_LIMIT_KEY_PATH` and `CHROME_BINARY`.
