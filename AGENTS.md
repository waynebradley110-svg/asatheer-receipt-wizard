# Membership reporting
- Use `memberData` to paginate members and services separately; nested Data API reads can silently truncate counts.
- Use `membershipMetrics` for status, zone affiliation, and period counts; shared rules prevent different screens disagreeing.
- Weekly/monthly membership reports count unique people active during each labelled period from stored service history, not payments or summed daily counts.