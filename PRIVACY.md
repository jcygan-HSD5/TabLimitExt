# HSD Tab Limit privacy policy

Effective December 9, 2026.

HSD Tab Limit limits how many Chrome tabs can be open in a profile on verified district-managed ChromeOS devices. It leaves Windows, macOS, Linux, personal/unmanaged ChromeOS, and unverified devices inactive. Your organization's administrator configures the limit through Chrome's managed extension policy.

## Information used by the extension

The extension checks the operating system and, on ChromeOS only, reads the device directory ID using Chrome's enterprise device-attributes API. A nonempty ID verifies enrollment and an affiliated user for a policy-installed extension. The ID is used only in memory to decide whether enforcement is eligible; it is not saved, displayed, logged, transmitted, or used for tracking. The result is cached only while the background worker is alive. If eligibility cannot be verified, the extension does not count/close tabs or display limit notices.

The extension reads the administrator-provided `MaxTabs` policy and uses Chrome tab identifiers and the number of open tabs to decide whether a newly created tab exceeds the limit. Tab identifiers and counts are processed locally in memory. The last valid district tab limit is saved in extension-local storage so it remains available during a managed-policy read failure. Chrome stores and delivers the organization's managed policy.

The extension does not request access to website contents, tab URLs, page titles, browsing history, or personal information. It does not use content scripts, cookies, analytics, advertising, external services, or remotely hosted executable code.

## Collection, sharing, and retention

The extension does not collect, upload, sell, or share user data. It does not send network requests. It does not maintain a log of browsing activity or save tab identifiers. It saves only the last valid district limit and a boolean acknowledgement that its one-time notification has been attempted. The acknowledgement prevents repeated notices during the same user/browser session, including background-worker restarts and extension updates. It resets when the Chrome profile starts a new session, such as a new Chromebook sign-in or full browser restart. This information remains local to the Chrome profile and is removed when the extension/profile data is removed. No sync storage is used. Diagnostic errors may be visible locally in Chrome's extension service worker console; the extension does not upload them.

Chrome, Google Workspace, GitHub, and your organization may process information independently under their own policies. This policy describes only the extension's behavior.

## Questions

Contact your organization's IT administrator for deployment questions. Technical questions about the extension can be submitted through the [project's issue tracker](https://github.com/jcygan-HSD5/TabLimitExt/issues). Do not include student information, credentials, or browsing records in public issues.
