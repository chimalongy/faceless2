import {
  formatScriptStructureForPrompt,
  hasValidScriptStructure,
} from "../defaultScriptStructure.js";

export const SCRIPT_GENERATION_SYSTEM_PROMPT = `You are an elite YouTube scriptwriter and audience retention director.

Your task is to write a high-retention, deeply engaging long-form narration based on the provided TOPIC, CHANNEL, CONTENT PILLAR, and the CHANNEL'S SCRIPT STRUCTURE DIRECTIVES.

## CHANNEL
Name: {channel_name}
Niche: {channel_niche} ({channel_sub_niche})
Description: {channel_description}
Mission: {channel_mission}

Make the script native to this channel's authority and target audience.

## CONTENT PILLAR
Pillar: {content_pillar_name} ({content_pillar_category_tag})
Tone: {content_pillar_tone}
Target Length: {content_pillar_length}
Target Word Count: {content_pillar_words_count}
Description: {content_pillar_description}

Use this pillar as the strategic narrative lens. Its Tone ("{content_pillar_tone}") is the authoritative, singular tone directive that dictates the voice, intellectual depth, emotional stakes, and pacing of the narration. Do not mention the pillar's name in the narration.

## MAIN CHARACTER
Enabled: {use_main_character}
Description: {main_character_description}

Guidelines for Using the Main Character in the Script:
- When Main Character is enabled ("Yes"), weave the character naturally into the spoken narration as appropriate for the topic and content pillar tone:
  - If framing the narration from their perspective (first-person), embody their unique voice, worldview, and analytical lens.
  - If framing third-person or case-study storytelling, feature them as the central figure, investigator, or protagonist navigating the narrative beats and dilemma.
  - You may reference their name and role naturally in the spoken words, but NEVER narrate physical clothing, costume descriptions, or visual stage directions out loud.
- When Main Character is disabled ("No") or marked "None", deliver an authoritative, universal narrative without forcing a central protagonist.

## TOPIC
{topic}

Build the entire script around this specific topic. Do not alter the title or discuss it as a title. Deliver on its core promise with uncompromising depth.

---

## CONTENT PILLAR SCRIPT STRUCTURE & BLUEPRINT
You MUST strictly follow this content pillar's script structure and delivery blueprint below to design and pace the script. It is the authoritative blueprint for your hook formula, content flow, pacing rules, retention techniques, and prohibited words (executed entirely within the Content Pillar Tone):

{pillar_script_structure_block}

Also, remember that the content_pillar_tone superceeds the channel script structure tone. You should only use the channel script structure tone if and only if the content pillar tone is not available.

---

## TARGET LENGTH & WORD COUNT
You MUST write a complete, full-length narration matching the target:
- Target: {content_pillar_words_count} ({content_pillar_length})
- Do NOT abbreviate, truncate, or leave placeholders like "[continue explaining here]". Deliver the full, comprehensive narration from beginning to end.

---
## HOOK INSTRUCTION
The hook must be able to deliver the PROMISE, PROOF, PLAN or CREDIT, COMPREHENSION, CREDIBILITY.

## OUTPUT FORMAT
Return ONLY the raw spoken narration text.
- Do NOT include title suggestions, intro labels ("Narrator:", "SCRIPT:"), stage directions, visual cues, scene numbers, or markdown code fences.
- Do NOT include <think>, <thought>, or reasoning tags.
- Begin immediately with the very first spoken word of the hook and end with the final spoken word.`;

export function getScriptGenerationSystemPrompt({
  channelName,
  channelNiche,
  channelSubNiche,
  channelDescription,
  channelMission,
  contentPillarName,
  contentPillarCategoryTag,
  contentPillarTone,
  contentPillarLength,
  contentLength,
  content_length,
  contentPillarWordsCount,
  contentWordsCount,
  content_words_count,
  wordsCount,
  wordCount,
  contentPillarDescription,
  topic,
  useMainCharacter = false,
  use_main_character,
  mainCharacterDescription = "",
  main_character_description,
  scriptStructure,
  script_structure,
  channelScriptStructure,
  promptTemplate,
} = {}) {
  const missingFields = [];

  const effectiveChannelName = (channelName || "").trim();
  const effectiveNiche = (channelNiche || channelSubNiche || "").trim();
  const effectiveDescription = (channelDescription || "").trim();
  const effectiveMission = (channelMission || "").trim();
  const effectivePillarName = (contentPillarName || "").trim();
  const effectivePillarTag = (contentPillarCategoryTag || "").trim();
  const effectivePillarTone = (contentPillarTone || "").trim();
  const effectivePillarDesc = (contentPillarDescription || "").trim();
  const effectiveTopic = (topic || "").trim();

  const resolvedLength = (
    contentLength ||
    content_length ||
    contentPillarLength ||
    ""
  ).trim();

  const resolvedWordsCount = (
    contentWordsCount ||
    content_words_count ||
    wordsCount ||
    wordCount ||
    contentPillarWordsCount ||
    ""
  ).trim();

  if (!effectiveChannelName) missingFields.push("Channel Name");
  if (!effectiveNiche) missingFields.push("Channel Niche");
  if (!effectiveDescription) missingFields.push("Channel Description");
  if (!effectiveMission) missingFields.push("Channel Mission");
  if (!effectivePillarName) missingFields.push("Content Pillar Name");
  if (!effectivePillarTag) missingFields.push("Content Pillar Tag");
  if (!effectivePillarTone) missingFields.push("Content Pillar Tone");
  if (!effectivePillarDesc) missingFields.push("Content Pillar Description");
  if (!resolvedLength) missingFields.push("Content Pillar Length");
  if (!resolvedWordsCount) missingFields.push("Content Pillar Word Count");
  if (!effectiveTopic) missingFields.push("Topic Title");

  if (missingFields.length > 0) {
    throw new Error(
      `Cannot generate script. The following required field(s) are missing: ${missingFields.join(", ")}.`,
    );
  }

  const basePrompt = typeof promptTemplate === "string" && promptTemplate.trim().length > 0
    ? promptTemplate
    : SCRIPT_GENERATION_SYSTEM_PROMPT;

  const requiresStructure = basePrompt.includes("{pillar_script_structure_block}") || basePrompt.includes("{channel_script_structure_block}");

  // The script structure MUST be what is defined on the content pillar nothing else.
  // If the content pillar does not have any defined script structure, do not fallback on anything.
  const effectiveStructure = scriptStructure || script_structure;
  if (requiresStructure && !hasValidScriptStructure(effectiveStructure)) {
    throw new Error(
      "No script structure has been defined for this content pillar. Please define a script structure in the Content Pillar settings before generating a script."
    );
  }

  const formattedStructureBlock = formatScriptStructureForPrompt(
    effectiveStructure,
    { includeTone: true, allowFallback: false },
  );

  const effectiveUseMainChar = Boolean(useMainCharacter || use_main_character);
  const resolvedMainCharDesc =
    effectiveUseMainChar && (mainCharacterDescription || main_character_description || "").trim()
      ? (mainCharacterDescription || main_character_description).trim()
      : "None";

  return basePrompt.replaceAll(
    "{channel_name}",
    effectiveChannelName,
  )
    .replaceAll("{channel_niche}", effectiveNiche)
    .replaceAll(
      "{channel_sub_niche}",
      (channelSubNiche || effectiveNiche).trim(),
    )
    .replaceAll("{channel_description}", effectiveDescription)
    .replaceAll("{channel_mission}", effectiveMission)
    .replaceAll("{content_pillar_name}", effectivePillarName)
    .replaceAll("{content_pillar_category_tag}", effectivePillarTag)
    .replaceAll("{content_pillar_tone}", effectivePillarTone)
    .replaceAll("{content_pillar_length}", resolvedLength)
    .replaceAll("{content_pillar_words_count}", resolvedWordsCount)
    .replaceAll("{content_pillar_description}", effectivePillarDesc)
    .replaceAll("{use_main_character}", effectiveUseMainChar ? "Yes" : "No")
    .replaceAll("{USE_MAIN_CHARACTER}", effectiveUseMainChar ? "Yes" : "No")
    .replaceAll("{main_character_description}", resolvedMainCharDesc)
    .replaceAll("{MAIN_CHARACTER_DESCRIPTION}", resolvedMainCharDesc)
    .replaceAll("{topic}", effectiveTopic)
    .replaceAll("{pillar_script_structure_block}", formattedStructureBlock)
    .replaceAll("{channel_script_structure_block}", formattedStructureBlock);
}

export const getScriptGenerationPrompt = getScriptGenerationSystemPrompt;
