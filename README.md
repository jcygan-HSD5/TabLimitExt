# In-House Tab Limit

A basic Manifest V3 Chrome extension for managed Chromebooks. Set one tab limit using Google Admin Console JSON. There are no student controls, website rules, accounts, subscriptions, external services, or build dependencies.

**Ready to deploy:** [Google Admin Console deployment guide](deployment/GOOGLE-ADMIN.md) · [Chrome Web Store submission text](deployment/WEB-STORE-LISTING.md) · [Privacy policy](PRIVACY.md) · [Download deployment kit](https://github.com/jcygan-HSD5/TabLimitExt/releases/tag/v1.0.0).

The deployment kit includes the extension upload ZIP, Admin Console JSON/text files, store icon, screenshot instructions, and submission text. This route uses a private Chrome Web Store item; you upload the ZIP and Google handles packaging. You do not need to sign a CRX yourself. A real store screenshot, publication under your Google publisher account, and the managed Chromebook pilot remain to be completed.

## Behavior

- Default limit: **10 tabs** if no valid administrator policy is supplied.
- One shared limit across all Chrome windows accessible to the extension in the current Chrome profile, including browser popup windows. Opening another window does not provide another allowance.
- Pinned, grouped, discarded, and ordinary tabs all count. The extension does not inspect their URLs or contents.
- At the limit, a newly created tab is closed. It can briefly appear because the Tabs API reports creation after it happens. This also applies to duplicated tabs, restored tabs reported as newly created, and tabs opened by websites.
- Installing, reloading, restarting, or lowering the policy does **not** automatically close already-open tabs. If the profile already has 15 tabs and the new limit is 10, those 15 remain; further new tabs close until the user gets below 10.
- The toolbar badge shows the configured **limit**, not the current count. Hover over the icon to see whether it came from administrator policy or the default.
- Managed policy updates apply as Chrome receives them. Each tab opening reads the policy again, including after the background service worker wakes up.

The limit is per Chrome profile, not a device-wide total across separate users, other browsers, Android apps, or Linux apps. Incognito tabs are accessible only if the extension is allowed in Incognito. For an enforced student rollout, disable Incognito and unmanaged guest browsing, or separately require and verify the extension in every allowed session. Force-installation alone does not grant Incognito access. See Google's [extension settings](https://support.google.com/chrome/a/answer/6177447?hl=en).

## Quick local test

1. Use a test Chrome profile with no work you need to preserve in newly opened tabs.
2. Visit `chrome://extensions` and enable **Developer mode** if your administrator permits it. This is Chrome's extension development toggle; Chromebook OS Developer Mode is not needed.
3. Choose **Load unpacked** and select the `extension` folder in this project, which contains `manifest.json`.
4. Pin **In-House Tab Limit** to the toolbar. With no policy, its badge should read `10`.
5. Open tabs up to 10 across several windows. Additional tabs should close. Close one existing tab and verify that you can open one replacement.

No `npm install` or build step is needed to load the extension. Unpacked loading is for testing; use a managed distribution method for deployment.

## Google Admin Console policy

Paste this into this extension's **Policy for extensions** field to allow 10 tabs:

```json
{
  "MaxTabs": {
    "Value": 10
  }
}
```

Change `10` to the desired positive integer. `policy/google-admin.json` contains the same ready-to-copy configuration. Use a JSON number, not a quoted string. The capitalized `Value` wrapper is the ChromeOS Admin Console format documented by [Chromium](https://new.chromium.org/administrators/configuring-policy-for-extensions/).

`MaxTabs` is the only custom setting. Valid values are integers from 1 to 2147483647. Missing or invalid values use 10; removing the policy also restores 10. Chrome validates policy against `extension/managed-schema.json` before exposing it through managed storage.

Inside the extension, Chrome exposes the value as `{ "MaxTabs": 10 }`. Do not include an extension ID wrapper or paste this into the browser's separate `ExtensionSettings` installation policy. Users cannot change the limit through this extension's UI.

If reading managed storage fails, the running worker retains its last successfully read limit. A fresh worker with a read failure uses 10 and logs the failure in its service worker console. Chrome tab query/removal failures are also logged; a failed check can leave that particular tab open, while later new tabs are still checked.

## Deploy to your organization

1. Run `npm test`, then `npm run package` with Node.js 18+ and the `zip` command installed. The generated file is `dist/in-house-tab-limit-1.0.0.zip`. The ZIP contains the extension files at its root; tests, documentation, and policy examples are excluded.
2. Upload that ZIP to the Chrome Web Store developer dashboard and publish it privately to your organization's domain. Domain publishing must be enabled by your Workspace administrator. Google requires a developer account and listing/review steps even for private extensions; see [private domain distribution](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution#private-visibility-domain-publishing). This project has not been published.
3. In Google Admin Console, open **Devices → Chrome → Apps & extensions → Users & browsers**. Some accounts show **Chrome browser → Apps & extensions** instead. Start with a small test organizational unit or group.
4. Add the published extension by its Web Store ID and set its installation policy to **Force install**. Avoid the separate option that explicitly allows users to disable it. Google's [force-install guide](https://support.google.com/chrome/a/answer/6306504?hl=en) describes managed installation.
5. Select the extension, locate **Policy for extensions**, paste the JSON above, and save. The custom policy field is documented in Google's [app and extension policy guide](https://support.google.com/chrome/a/answer/6177447?hl=en).
6. Sign in on a pilot Chromebook with a user in the selected organizational unit. Visit `chrome://policy`, select **Reload policies**, and find this extension's section. Check that `MaxTabs` has the intended value and no policy error.
7. Verify the pilot checks below before expanding to more users. Different organizational units can receive different limits through the same extension.

Google Admin does not install a source ZIP directly. If you prefer to avoid the Chrome Web Store, managed ChromeOS also supports a self-hosted extension with a signed CRX and an update manifest served from your own hosting. That distribution infrastructure is not included here; see [Google's self-hosted deployment documentation](https://developer.chrome.com/docs/extensions/how-to/distribute/host-on-linux).

For later Web Store updates, increment `extension/manifest.json`'s version, rebuild the ZIP, and upload it to the **same** listing so that the extension ID and existing Admin Console policies remain stable.

## Pilot checks on a Chromebook

Automated tests use a simulated Chrome API. These checks still need to be run on a managed Chromebook with real policy delivery:

1. Set `MaxTabs` to 3. Start with at most three tabs, allowing for `chrome://policy` itself to count. Confirm that the toolbar badge displays 3.
2. With three tabs open across multiple windows, try Ctrl+T, duplicating a tab, opening a link in a new tab, and opening a new browser window. Each excess new tab should close; the existing tabs should remain.
3. Close one tab, then open a new one. Confirm it remains open. Repeat with pinned and grouped tabs counting toward the limit.
4. Attempt a burst of new tabs, such as opening a bookmarks folder. Confirm the eventual count stays within the limit, provided the starting count was within it. During a burst, which new tabs remain is not guaranteed.
5. Raise the policy to 5 and refresh policies. Confirm that the badge changes and two additional tabs can remain. Lower it to 2; existing tabs remain, and new tabs close until the count is below 2.
6. Restart Chrome and repeat an opening attempt. Session restore can report restored tabs as new; those excess tabs may close.
7. Confirm that users cannot disable/remove the force-installed extension and that every allowed browsing session is covered, including your chosen Incognito/guest restrictions.

Troubleshooting: check the selected user OU/group and inheritance, the installed extension ID, and `chrome://policy` errors first. If the badge reads 10 unexpectedly, check the JSON spelling/case and type. Inspect **Service worker** under this extension in `chrome://extensions` for errors; `chrome.storage.managed.get("MaxTabs").then(console.log)` should return the policy number without the Admin Console wrapper. Close service worker DevTools when testing normal worker sleep/wake behavior.

## Development and privacy

```sh
npm test
npm run package
```

The automated suite checks limits across windows, rapid concurrent openings, startup/wake behavior, policy changes/removal, invalid values, API failures, and package references.

Only the `storage` permission is requested. Chrome's Tabs API can count and close tabs without the broader `tabs` permission, which would expose sensitive tab metadata; see the [Tabs API permission documentation](https://developer.chrome.com/docs/extensions/reference/api/tabs#permissions). There are no host permissions, content scripts, URL/history access, analytics, remote requests, or externally loaded code. Tab identifiers and the current limit are processed in memory. Nothing is collected or transmitted by this extension.
