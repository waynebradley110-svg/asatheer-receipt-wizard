# Membership reporting
- Use `memberData` to paginate members and services separately; nested Data API reads can silently truncate counts.
- Use `membershipMetrics` for status, zone affiliation, and period counts; shared rules prevent different screens disagreeing.
- Weekly/monthly membership reports count unique people active during each labelled period from stored service history, not payments or summed daily counts.
\n# Language presentation
- Wrap the app with LanguageProvider and use useTranslation for displayed UI text; keep stored values, identifiers, member names and user-entered notes unchanged.
- Add new English UI phrases to src/i18n/ar.ts and use logical positioning for RTL; source-level translation avoids mutating React-managed DOM nodes.