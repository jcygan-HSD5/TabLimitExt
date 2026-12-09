# Chrome Web Store submission text

Use the publisher account intended to own this organization's extension. The public GitHub project can coexist with private Web Store distribution.

## Store listing

**Name:** In-House Tab Limit

**Summary (already in the manifest):** Limits open tabs across Chrome windows using an administrator-managed tab limit.

**Language:** English

**Category:** Select the current productivity/workflow category offered by the dashboard.

**Detailed description:**

```text
In-House Tab Limit gives administrators a simple way to limit the number of open Chrome tabs on managed Chromebooks.

Set the MaxTabs policy through Google Admin Console. The extension shares one limit across Chrome windows in each signed-in profile, and counts ordinary, pinned, and grouped tabs. The default is 10 tabs when no valid managed policy is configured.

When the limit is reached, additional newly created tabs close. The toolbar badge shows the configured limit. There are no student settings, website lists, or content filtering rules.

Installing the extension or lowering its policy preserves tabs already open. New tabs close until the count is below the limit. An excess tab may briefly appear before closing because Chrome notifies extensions after creating it.

The extension processes tab identifiers and counts locally. It does not read page contents, tab URLs, titles, or browsing history, and does not collect or transmit user data. It has no analytics, advertising, accounts, or external services.

The tab limit applies per Chrome profile. Administrators should configure installation and browsing-session policies for the users and sessions they intend to manage.

Source code, administration instructions, and the MaxTabs JSON example:
https://github.com/jcygan-HSD5/TabLimitExt
```

**Homepage:** <https://github.com/jcygan-HSD5/TabLimitExt>

**Support URL:** <https://github.com/jcygan-HSD5/TabLimitExt/issues>

**Store icon:** `icon128.png` from the deployment kit, or `extension/icons/icon128.png` in the source repository.

**Screenshot:** Capture a real screenshot using `SCREENSHOT.md`. One 1280×800 or 640×400 screenshot is required before submission. A screenshot is not included in this kit because the attempted isolated Chrome test did not enable the extension. The publisher's account details, real screenshot, Web Store publication, and pilot validation remain to be completed.

## Privacy practices

**Single purpose description:**

```text
Limit the number of open Chrome tabs per profile to the administrator-configured MaxTabs value, closing excess newly created tabs.
```

**storage permission justification:**

```text
The storage permission is used only to read MaxTabs from chrome.storage.managed and receive managed policy change events. This allows an organization's administrator to configure the tab limit through Google Admin Console. The extension does not write local or sync storage or use storage to collect browsing activity.
```

**Remote code:** No. All executable code is bundled with the extension.

**Collected user data:** None. The extension processes tab identifiers and counts locally in memory; it does not transmit, collect, sell, or share them. It does not request host permissions or the broader tabs permission that exposes sensitive tab metadata.

**Privacy policy URL:** <https://github.com/jcygan-HSD5/TabLimitExt/blob/main/PRIVACY.md>

Review the dashboard's required certifications against these statements before submitting; they must accurately describe the version you upload.

## Reviewer test instructions

```text
No login or external service is required. In an unmanaged test profile with no MaxTabs policy, the default limit is 10.

Start below 10 tabs, then open tabs across multiple Chrome windows until 10 are open. Additional newly created tabs should close, preserving existing tabs. The toolbar badge displays 10. Close one tab and confirm one replacement can stay open. Pinned/grouped tabs count toward the same limit.

For enterprise policy testing, MaxTabs is an integer in managed storage. Google Admin Console JSON example:
{"MaxTabs":{"Value":3}}

After policy delivery, the badge should display 3 and new tabs should close when that limit is exceeded. Lowering the policy preserves tabs already open. No browsing data is transmitted and no remote code is used.
```

## Distribution

Choose **Private → your Workspace domain/organization** for an in-house deployment. Enable domain publishing through the organization's administrator if that option is unavailable. Submit and publish under your own publisher account, then copy the assigned extension ID into Google Admin Console.

Official references: [upload and publication](https://developer.chrome.com/docs/webstore/publish), [listing fields and images](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy), and [private domain publishing](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution#private-visibility-domain-publishing).
