# In-House Tab Limit privacy policy

Effective December 9, 2026.

In-House Tab Limit limits how many Chrome tabs can be open in a profile. Your organization's administrator configures the limit through Chrome's managed extension policy.

## Information used by the extension

The extension reads the administrator-provided `MaxTabs` policy and uses Chrome tab identifiers and the number of open tabs to decide whether a newly created tab exceeds the limit. This information is processed locally in memory. Chrome stores and delivers the organization's managed policy.

The extension does not request access to website contents, tab URLs, page titles, browsing history, or personal information. It does not use content scripts, cookies, analytics, advertising, external services, or remotely hosted executable code.

## Collection, sharing, and retention

The extension does not collect, upload, sell, or share user data. It does not send network requests. It does not maintain a log of browsing activity or save tab identifiers. Diagnostic errors may be visible locally in Chrome's extension service worker console; the extension does not upload them.

Chrome, Google Workspace, GitHub, and your organization may process information independently under their own policies. This policy describes only the extension's behavior.

## Questions

Contact your organization's IT administrator for deployment questions. Technical questions about the extension can be submitted through the [project's issue tracker](https://github.com/jcygan-HSD5/TabLimitExt/issues). Do not include student information, credentials, or browsing records in public issues.
