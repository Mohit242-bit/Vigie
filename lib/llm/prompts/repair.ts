export const repairPrompt = (errors: string) =>
  `Your previous reply was not valid for the required JSON schema. Errors: ${errors.slice(0, 600)}.\nReply again with ONLY the corrected JSON object. No prose, no code fences.`;
