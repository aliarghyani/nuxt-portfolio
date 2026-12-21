// Conservative budget for mailto handoff to email clients. The application
// switches to copy and paste above this limit without shortening the inquiry.
export const consultingDraftBudget = 2000;

export function buildConsultingDraft(
  recipient: string,
  subject: string,
  lines: string[],
) {
  const body = lines.join("\n").replace(/\r\n?|\n/g, "\r\n");
  const subjectOnlyHref = `mailto:${recipient}?subject=${encodeURIComponent(subject)}`;
  const href = `${subjectOnlyHref}&body=${encodeURIComponent(body)}`;
  return {
    body,
    subjectOnlyHref,
    fullHref: href.length <= consultingDraftBudget ? href : null,
    encodedLength: href.length,
  };
}
