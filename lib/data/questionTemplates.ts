export interface QuestionTemplate {
  friendly: string;
  formal: string;
}

// Spec §12. "{quote}" = the client's words. Keys are lexicon questionKeys, "reference_product",
// or decision keys. Decisions without a template fall back to fallbackTemplate(label).
export const QUESTION_TEMPLATES: Record<string, QuestionTemplate> = {
  "vague:time": {
    friendly:
      'You mentioned "{quote}" — what date do you need it by, and is that for launch or a first draft?',
    formal:
      'Could you please confirm the exact date behind "{quote}", and whether it refers to launch or a first draft?',
  },
  "vague:style": {
    friendly: 'You\'d like it "{quote}" — could you share 2–3 websites or designs you like?',
    formal: 'Could you please share 2–3 websites or designs that show what you mean by "{quote}"?',
  },
  "vague:quantity": {
    friendly: 'You mentioned "{quote}" — how many exactly?',
    formal: 'Could you please confirm the exact number you mean by "{quote}"?',
  },
  "vague:hedge": {
    friendly: 'You said "{quote}" — is this a must-have for this project or a later add-on?',
    formal:
      'Could you please confirm whether "{quote}" is required for this project or can be added later?',
  },
  "vague:budget": {
    friendly:
      'You mentioned "{quote}" — what\'s the exact budget, and does it include hosting/third-party costs?',
    formal:
      'Could you please confirm the exact budget behind "{quote}", and whether it includes hosting or third-party costs?',
  },
  "vague:usability": {
    friendly: 'When you say "{quote}", what would that look like for you in practice?',
    formal: 'Could you please describe what "{quote}" would look like in practice?',
  },
  // Not in spec §12 (lexicon kinds scope-wide and responsibility had no template); see DECISIONS.md.
  "vague:scope": {
    friendly: 'You mentioned "{quote}" — which specific features or items should that include?',
    formal: 'Could you please list the specific features or items that "{quote}" should include?',
  },
  "vague:responsibility": {
    friendly: 'You mentioned "{quote}" — what exactly should I handle, and for how long?',
    formal: 'Could you please confirm what "{quote}" covers, and for how long?',
  },
  reference_product: {
    friendly: 'You mentioned "{quote}" — which parts of it do you need in your project?',
    formal: 'Could you please confirm which parts of "{quote}" you need in your project?',
  },
  deadline_date: {
    friendly: "What date do you need this finished by?",
    formal: "Could you please confirm the date by which this must be finished?",
  },
  budget: {
    friendly: "What budget have you set aside for this?",
    formal: "Could you please share the budget you have set aside for this project?",
  },
  page_count: {
    friendly: "Which pages do you need on the site?",
    formal: "Could you please list the pages you need on the site?",
  },
  core_features: {
    friendly:
      "Which features must it have at launch (e.g. contact form, booking, payments, login)?",
    formal:
      "Could you please list the features required at launch (e.g. contact form, booking, payments, login)?",
  },
  content_owner: {
    friendly: "Will you provide the text and images, or should I include writing them?",
    formal:
      "Could you please confirm whether you will provide the text and images, or whether I should include writing them?",
  },
  hosting_domain: {
    friendly: "Do you already have a domain and hosting, or should I set them up in your name?",
    formal:
      "Could you please confirm whether you already have a domain and hosting, or whether I should set them up in your name?",
  },
  sign_off: {
    friendly: "Who will give the final approval?",
    formal: "Could you please confirm who will give the final approval?",
  },
  acceptance_criteria: {
    friendly: "What would make you say the project is complete?",
    formal: "Could you please describe what would make the project complete for you?",
  },
  revision_rounds: {
    friendly: "How many rounds of changes would you expect? (I usually include 2.)",
    formal:
      "Could you please confirm how many rounds of changes you expect? (I usually include 2.)",
  },
  platforms: {
    friendly: "Should the app be on Android, iOS, or both?",
    formal: "Could you please confirm whether the app should be on Android, iOS, or both?",
  },
  backend_data: {
    friendly: "Will you need an admin panel to manage orders/users?",
    formal: "Could you please confirm whether you need an admin panel to manage orders or users?",
  },
  store_publishing: {
    friendly: "Should the app be published under your own developer account?",
    formal:
      "Could you please confirm whether the app should be published under your own developer account?",
  },
  design_deliverables: {
    friendly: "Apart from the logo, which items do you need (colours, fonts, business card…)?",
    formal:
      "Could you please list the items you need apart from the logo (colours, fonts, business card…)?",
  },
  concept_count: {
    friendly: "How many initial concepts would you like to choose from?",
    formal: "Could you please confirm how many initial concepts you would like to choose from?",
  },
  file_formats: {
    friendly: "Which file formats do you need for the final files?",
    formal: "Could you please confirm the file formats you need for the final files?",
  },
  content_quantity: {
    friendly: "How many pieces do you need, and over what period?",
    formal: "Could you please confirm how many pieces you need, and over what period?",
  },
  tone_voice: {
    friendly: "How should the content sound — formal, friendly, playful?",
    formal:
      "Could you please describe the tone the content should have (formal, friendly, playful)?",
  },
};

/** Spec §12 "(others)": built from the decision label. */
export function fallbackTemplate(label: string): QuestionTemplate {
  const l = label.toLowerCase();
  return {
    friendly: `Could you confirm the ${l}?`,
    formal: `Could you please confirm the ${l}?`,
  };
}
