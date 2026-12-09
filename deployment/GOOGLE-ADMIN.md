# Deploy In-House Tab Limit through Google Admin Console

This guide uses private Chrome Web Store publishing for managed Google Workspace for Education users. You upload a ZIP; Google handles extension packaging and distribution. You do not need to create or sign a CRX yourself for this route.

Google's [custom extension instructions](https://support.google.com/chrome/a/answer/2714278?hl=en) separate publishing from management: upload the ZIP to the Chrome Web Store, then configure its extension ID in Google Admin Console. An Education Plus subscription does not turn a GitHub ZIP URL into an installable extension. The Admin Console's **Add by URL** option creates a website/PWA entry; it is not a source-ZIP installer. See Google's [app configuration guide](https://support.google.com/chrome/a/answer/6177447?hl=en).

## Files to use

Download the **google-admin-deployment-1.0.0.zip** asset from the [GitHub release](https://github.com/jcygan-HSD5/TabLimitExt/releases/tag/v1.0.0), and extract it. It includes:

| File | Where it goes |
| --- | --- |
| `in-house-tab-limit-1.0.0.zip` | Upload this inner ZIP to the Chrome Web Store developer dashboard. |
| `google-admin.json` | Paste its contents in this extension's **Policy for extensions** field in Google Admin Console. |
| `google-admin.txt` | The same JSON, for consoles that offer policy upload from a text file. |
| `icon128.png` | Store listing icon. |
| `SCREENSHOT.md` | Instructions for capturing the required store screenshot during the local test/pilot. |
| `WEB-STORE-LISTING.md` | Ready-to-copy description, permission justification, privacy URL, and reviewer instructions. |
| `PRIVACY.md` | Privacy policy, also available at the public GitHub URL listed below. |
| `CHECKSUMS.sha256` | SHA-256 checksums for the included files. |

The outer deployment kit is not the extension upload ZIP. It contains the upload ZIP and the supporting deployment files.

## 1. Publish the upload ZIP privately

1. Sign in to the [Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole) using the account that should own the school's extension. Complete publisher registration if needed.
2. Choose **New item** / **Add new item**, then upload `in-house-tab-limit-1.0.0.zip`. Do not upload GitHub's **Source code (zip)** download or the outer deployment kit.
3. Complete the listing using `WEB-STORE-LISTING.md`. Upload `icon128.png` and a real screenshot captured following `SCREENSHOT.md`. Provide the publisher's required contact information in your account settings.
4. On **Privacy practices**, paste the single-purpose description and `storage` permission justification from the listing file. Select no remote code and no collected user-data categories. Review and complete Google's required data-use certifications.
5. Use this privacy policy URL: <https://github.com/jcygan-HSD5/TabLimitExt/blob/main/PRIVACY.md>.
6. On **Distribution**, choose **Private** and your Workspace organization/domain. Domain publishing must be enabled by your administrator. If that option is unavailable, configure the organization's Chrome Web Store publishing permissions first; see [private domain publishing](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution#private-visibility-domain-publishing).
7. Submit for review and complete publication. Copy the **32-character extension ID** from the published item. Its value comes from the Web Store item; it is not the GitHub repository name or the ID of a local unpacked development copy.

There is no Web Store item/ID configured in this project yet. Publication must be completed under your chosen Google publisher account before the Admin Console installation entry can be filled in. Google documents the [ZIP upload and review steps](https://developer.chrome.com/docs/webstore/publish).

## 2. Force-install for a pilot organizational unit

1. Sign in to [Google Admin Console](https://admin.google.com).
2. Open **Devices → Chrome → Apps & extensions → Users & browsers**. Depending on the account/navigation, the first menu may be **Chrome browser**.
3. Select a small test organizational unit containing your **pilot users**. These settings apply to the signed-in users, so select their user OU rather than relying only on the Chromebook's device OU.
4. Click **+ → Add Chrome app or extension by ID** and use the ID from step 1. Select the Chrome Web Store source. If asked for its update URL, use `https://clients2.google.com/service/update2/crx`.
5. Set **Installation policy → Force install**, or **Force install + pin to browser toolbar** so the limit badge is easy to see. Choose the option that prevents users from disabling the extension.
6. Select the extension and locate **Policy for extensions**. Paste the following JSON, changing the number as needed, then save/override the pilot OU's setting:

```json
{
  "MaxTabs": {
    "Value": 10
  }
}
```

`MaxTabs` is a positive integer; missing or invalid settings use 10. The capitalized `Value` wrapper belongs in the Admin Console JSON. This is the extension's custom policy, not the browser's separate `ExtensionSettings` installation policy. Different OUs can receive different limits with the same extension ID.

Google's [force-install guide](https://support.google.com/chrome/a/answer/6306504?hl=en) and [extension policy settings](https://support.google.com/chrome/a/answer/6177447?hl=en) describe these controls. The [Chromium policy format guide](https://new.chromium.org/administrators/configuring-policy-for-extensions/) documents the JSON wrapper.

## 3. Verify on a managed Chromebook

1. Sign in with a pilot user and allow Chrome to receive policy. At `chrome://policy`, click **Reload policies** and find **In-House Tab Limit**. Confirm `MaxTabs` has the intended number and no error.
2. Check `chrome://extensions` for the installed extension and version `1.0.0`. Its pinned toolbar badge should show the configured limit.
3. Start with fewer than the allowed number of tabs. Open tabs across multiple windows until the limit is reached. Confirm additional new tabs and new browser windows close. Existing tabs should remain.
4. Close one tab and open a replacement. Confirm the replacement stays open. Repeat with pinned/grouped tabs, which also count.
5. Change `MaxTabs` in the pilot OU, save, and refresh policies on the Chromebook. Confirm the badge and new-tab behavior change. Lowering the limit preserves existing tabs; new tabs close until the count is below the limit.
6. Restart Chrome and repeat a new-tab attempt. Restored tabs reported as new tab creations may also close when over the limit.
7. Confirm users cannot disable/remove the extension. Ensure Incognito and guest/unmanaged sessions are disabled or separately covered by your organization's policy. Force-installing in the regular profile alone does not grant Incognito access.

After the pilot passes, apply the same extension installation entry and JSON to the intended user OUs/groups.

## Updates and troubleshooting

Upload later extension versions to the same Web Store item. Google-hosted extension updates use the same extension ID, so existing installation and `MaxTabs` policies continue to apply. Avoid pinning a version in Admin Console unless you intentionally want to stop automatic updates.

If the badge stays at 10, check the selected user's OU/group, inherited settings, extension ID, JSON capitalization, numeric type, and `chrome://policy` errors. If the custom policy field is unavailable, confirm the published package includes `managed-schema.json` and its manifest declaration. If a tab remains after a Chrome API failure, inspect the extension service worker console; later newly created tabs are still checked.

GitHub hosts the source, release ZIP, and supporting files. Google Web Store publication and the managed Chromebook pilot have not been performed by preparing this kit.

Validation for this kit: all 13 automated tests pass. Chrome's unpacked loader accepted the package in an isolated local profile, but reported the extension disabled, so the attempted live browser check could not verify tab enforcement or produce a usable screenshot. This is not a passed browser test. Capture the screenshot and verify live operation on an allowed local development profile or pilot Chromebook before rollout.
