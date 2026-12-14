/**
 * The Admin edits the internship tracks as one text (FR-INT-01). When it is
 * written as "Name: description." sentences, show each track as its own card;
 * otherwise return null and the text is shown as one block.
 */
export function parseTracks(text: string): { title: string; text: string }[] | null {
  const parts = text.trim().split(/(?<=[.!?])\s+(?=[^.:]{1,40}:\s)/);
  if (parts.length < 2) return null;
  const tracks: { title: string; text: string }[] = [];
  for (const part of parts) {
    const match = /^([^.:]{1,40}):\s*([\s\S]+)$/.exec(part.trim());
    if (!match?.[1] || !match[2]) return null;
    const body = match[2].trim();
    tracks.push({ title: match[1].trim(), text: body.charAt(0).toUpperCase() + body.slice(1) });
  }
  return tracks;
}
