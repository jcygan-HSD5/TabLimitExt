# HSD Tab Limit

A basic Chrome extension that enforces tab limits only on verified district-managed ChromeOS devices. Set one tab limit using Google Admin Console JSON. Deploy directly from GitHub using **extension ID + custom update URL**.

## Deploy in Google Admin Console

Open **Devices → Chrome → Apps & extensions → Users & browsers**, select the user OU, then **+ → Add Chrome app or extension by ID → From a custom URL**.

**Extension ID**

```text
mcolokmcdjehkkkjnhoanhndgkcackaf
```

**Custom update URL**

```text
https://raw.githubusercontent.com/jcygan-HSD5/TabLimitExt/main/deployment/updates.xml
```

Choose **Force install**, then set **Policy for extensions** to:

```json
{
  "MaxTabs": {
    "Value": 10
  }
}
```

Change `10` to the desired positive integer. Save and test on a pilot Chromebook. No Web Store submission, screenshots, or developer account is needed for this custom URL route. Packaging is already handled in the release files.

[Full deployment instructions](deployment/GOOGLE-ADMIN.md) · [Copyable Admin Console values](deployment/admin-console-values.txt) · [Release files](https://github.com/jcygan-HSD5/TabLimitExt/releases/tag/v1.2.0) · [Privacy policy](PRIVACY.md).

## Device scope

Enforcement requires ChromeOS, a policy-force-installed extension, and a nonempty device directory ID from Chrome's `enterprise.deviceAttributes` API. Chrome returns no ID for an unaffiliated user. In this district-managed deployment, that verifies enrollment and the student's affiliation with the device's managing organization.

Windows, macOS, Linux, other operating systems, personal/unmanaged Chromebooks, and unverified/unaffiliated ChromeOS sessions are inactive. Signing in with a school account or receiving `MaxTabs` policy alone does not activate enforcement on a personal Chromebook. A managed Windows device is also inactive: the scope is specifically managed ChromeOS.

If enrollment cannot be verified, no tabs are counted or closed and no limit notifications are attempted. The toolbar badge is cleared, and the diagnostic popup explains the inactive state. The extension can still be installed by user policy on other devices; it remains inactive there. Transient verification errors are retried on later events.

The device ID is used only as an in-memory enrollment check. It is not saved, shown in diagnostics, logged, or transmitted. See [Chrome's enterprise device-attributes documentation](https://developer.chrome.com/docs/extensions/reference/api/enterprise/deviceAttributes?hl=en).

## Behavior

On an eligible managed ChromeOS device:

- Default limit: **10 tabs** if no valid administrator policy is supplied.
- One shared limit across all Chrome windows accessible to the extension in the current profile, including browser popup windows.
- Pinned, grouped, discarded, and ordinary tabs all count. The extension does not inspect URLs or contents.
- When the limit is exceeded, the newly created tab closes. It can briefly appear because Chrome reports creation after it happens. This also applies to duplicated tabs, restored tabs reported as newly created, and tabs opened by websites.
- Installing, reloading, restarting, or lowering the policy does **not** automatically close already-open tabs. If the profile already has 15 tabs and the new limit is 10, those 15 remain; new tabs close until the count is below 10.
- The toolbar badge shows the configured **limit**, not the current count. Click **HSD Tab Limit** in Chrome’s extensions menu (the puzzle-piece icon), or click its pinned toolbar icon, to open a read-only diagnostic popup. It shows device scope, current tabs, district limit, policy source, and installed version. GoGuardian may impose a lower classroom limit.
- The first successfully blocked new-tab attempt triggers one silent notification explaining the district’s performance limit. The acknowledgement resets at the next Chrome profile startup: a new Chromebook sign-in or full Chrome browser restart. Repeated attempts, background-worker wakes, extension updates, and policy changes within the same user session do not repeat it. Closing/reopening a window while Chrome keeps running does not start a new session; a GoGuardian class/Scene change does not reset it either. No notification appears merely from opening the diagnostic popup.
- Managed policy changes apply as Chrome delivers them. Each new-tab check reads policy again, including after the background worker wakes up.

The cap is per Chrome profile rather than a device-wide total across separate users, browsers, Android apps, or Linux apps. Incognito tabs are accessible only when the extension is allowed in Incognito. Configure your organization's Incognito/guest sessions so the intended browsing sessions are covered. Regular-profile force-installation alone does not grant Incognito access.

## Policy details

`MaxTabs` is the only setting. Valid values are integers from 1 to 2147483647. Missing or invalid values use 10; deleting the policy also restores 10. Chrome validates the policy against `extension/managed-schema.json`.

Use the capitalized `Value` wrapper shown above in Admin Console. Chrome exposes the managed value inside the extension as `{ "MaxTabs": 10 }`. Set this under the extension's **Policy for extensions** field, separate from browser installation policy. Different user OUs/groups can receive different limits.

The last valid administrator limit is saved locally and restored before policy is read after a worker/browser restart. If managed storage is unavailable, that saved limit remains in effect and the diagnostic popup labels it as saved policy. A successful read with missing/invalid policy deliberately clears the saved value and returns to 10. If no saved limit exists during an outage, 10 is used. Chrome tab-query/removal failures are logged locally; a failed check can leave that particular tab open while later new tabs are still checked.

## Local testing and development

An unpacked/local installation cannot pass the enterprise eligibility check and remains inactive. For a live enforcement test, force-install a pilot release on an enrolled Chromebook with an affiliated school account. To inspect the source/UI locally, load the `extension` folder through `chrome://extensions` → **Developer mode → Load unpacked** on an approved test profile. No build is required. The manifest's public key keeps the unpacked extension ID aligned with the managed deployment ID.

```sh
npm test
npm run package
```

Tests require Node.js 18+. Packaging also requires `zip`, Chrome, and the existing local package key at `.signing/tab-limit.pem`; set `TAB_LIMIT_KEY_PATH` or `CHROME_BINARY` for another build environment. The key is excluded from Git and release artifacts. Retain a private backup so later updates keep the same ID. The packager creates the installable CRX, source ZIP, and administrator handoff kit, and verifies the CRX identity/signature before finishing.

For updates, keep the same key, increment the version, update `deployment/admin-console-values.json` and `deployment/updates.xml`, build and upload the versioned release, and publish the updated XML at its existing URL. The Admin Console ID/URL remain unchanged.

## Privacy and validation

The `storage` permission reads managed policy and saves the last valid district limit and a current-session notification acknowledgement locally. The `notifications` permission displays that single district notice. The `enterprise.deviceAttributes` permission verifies enrolled ChromeOS eligibility through a transient device directory ID check; it does not add tracking or remote directory access. There are no host permissions, content scripts, browsing-history access, analytics, remote requests, or externally loaded executable code. Chrome's Tabs API counts and closes tabs without requesting the broader `tabs` permission that exposes sensitive metadata. Tab identifiers/counts are processed locally in memory; only the saved district limit and notification acknowledgement persist locally. See [PRIVACY.md](PRIVACY.md).

Automated tests cover inactive Windows/macOS/Linux devices, personal/unaffiliated ChromeOS, enrollment failures and recovery, shared limits, rapid concurrent openings, worker startup, persistent policy fallback, one-time notification suppression, read-only diagnostics, managed policy changes, invalid settings, and API failures. Package checks verify identity, signature, archive integrity, and update metadata. Managed Chromebook installation and policy delivery still need a pilot; releasing the files does not change your Google tenant.

References: Google's [custom URL installation instructions](https://support.google.com/chrome/a/answer/6177447?hl=en), [self-hosted update settings](https://support.google.com/chrome/a/answer/11190170?hl=en), and [managed policy format](https://new.chromium.org/administrators/configuring-policy-for-extensions/).
