# Capture the required Chrome Web Store screenshot

Google requires at least one real screenshot at **1280×800** or **640×400**, with square corners and no added padding. See [Google's image requirements](https://developer.chrome.com/docs/webstore/images#screenshots).

1. On a test Chrome profile or pilot Chromebook where extension development is permitted, extract the **inner** `in-house-tab-limit-1.0.0.zip` to a folder.
2. Open `chrome://extensions`, enable its **Developer mode** toggle, and choose **Load unpacked**. Select the extracted folder containing `manifest.json`. Do not change Chromebook OS Developer Mode.
3. Confirm **In-House Tab Limit** is enabled. Pin its icon to the toolbar and confirm the badge displays `10` when no managed policy is set. Verify an excess new tab closes. Use neutral test pages and no student data.
4. Capture Chrome showing the pinned icon/limit and representative open tabs. Alternatively, show the actual enabled extension's details page. Keep browser controls visible when they demonstrate the feature. Crop/resize to 1280×800 or 640×400 without fabricating UI or results.
5. Upload the resulting PNG/JPEG to the **Screenshots** field of the Web Store listing. A screenshot of an unpacked installation can show a different extension ID than the published item; use the published item's ID for Admin Console.

This kit includes the upload ZIP and store icon, but no fabricated screenshot. If the extension is disabled by local policy, use an approved test device or involve your organization's Chrome administrator.
