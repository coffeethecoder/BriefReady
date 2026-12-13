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
    friendly:
      'You said "{quote}" — could you share 2–3 examples you like (websites, designs or posts), so I match what you have in mind?',
    formal:
      'Could you please share 2–3 examples (websites, designs or posts) that show what you mean by "{quote}"?',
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
  // Round 3: every decision now has its own question (walkthrough found the fallback garbled).
  deadline_meaning: {
    friendly: "Is that date for the launch, a first draft, or the final files?",
    formal:
      "Could you please confirm whether the date is for the launch, a first draft or the final files?",
  },
  style_reference: {
    friendly:
      "Could you share 2–3 websites or designs you like, so I match the look you have in mind?",
    formal: "Could you please share 2–3 websites or designs that show the look you would like?",
  },
  brand_assets: {
    friendly: "Do you already have a logo, brand colours and fonts I should use?",
    formal:
      "Could you please confirm whether you have a logo, brand colours and fonts for me to use?",
  },
  cms_needed: {
    friendly:
      "Will you want to edit the text and photos yourself later, or should I handle updates?",
    formal:
      "Could you please confirm whether your team will edit the content after launch, or whether updates should come through me?",
  },
  devices: {
    friendly:
      "Should it work on phones, tablets and computers, and are there any browsers you especially need?",
    formal: "Could you please confirm which devices and browsers the site must support?",
  },
  languages: {
    friendly: "Which languages should the site be in?",
    formal: "Could you please confirm which languages the site needs?",
  },
  seo_scope: {
    friendly: "Should I include SEO (helping it show up on Google), or just build the site?",
    formal: "Could you please confirm whether SEO work is part of this project?",
  },
  maintenance: {
    friendly: "After launch, do you want me to look after updates and fixes? If so, for how long?",
    formal: "Could you please confirm whether support after launch is needed, and for how long?",
  },
  user_accounts: {
    friendly: "Will users need to sign up and log in? If so, how (phone OTP, email, Google)?",
    formal: "Could you please confirm whether users need accounts, and how they should log in?",
  },
  payments: {
    friendly:
      "Will people pay in the app? If so, which payment provider, and whose account will the money go to?",
    formal:
      "Could you please confirm whether in-app payments are needed, which provider to use and who holds the account?",
  },
  design_assets: {
    friendly: "Do you already have designs (for example in Figma), or should I create them?",
    formal:
      "Could you please confirm whether designs will be provided or should be created as part of this project?",
  },
  usage_context: {
    friendly: "Where will the design be used: print, website, social media, signage?",
    formal:
      "Could you please confirm where the design will be used (print, web, social media, signage)?",
  },
  existing_assets: {
    friendly: "Do you have an existing logo, colours or brand guide I should keep or match?",
    formal: "Could you please share any existing brand assets that should be kept or matched?",
  },
  rights_ownership: {
    friendly: "Should the final files and full rights be yours once the project is paid?",
    formal: "Could you please confirm the ownership and usage rights you need for the final files?",
  },
  content_type: {
    friendly: "What kind of content do you need: blog posts, social posts, reels, emails?",
    formal:
      "Could you please confirm the type of content required (blog posts, social posts, videos, emails)?",
  },
  content_length: {
    friendly: "Roughly how long should each piece be (word count, or seconds for videos)?",
    formal: "Could you please confirm the expected length of each piece (word count or duration)?",
  },
  topics_keywords: {
    friendly: "Which topics or keywords should the content cover?",
    formal: "Could you please share the topics or keywords the content should cover?",
  },
  source_material: {
    friendly: "Will you send the facts and product details, or should I research them?",
    formal:
      "Could you please confirm who provides the facts and product information for the content?",
  },
  channels: {
    friendly: "Where will the content go: Instagram, LinkedIn, your blog, email?",
    formal: "Could you please confirm the channels or platforms the content is for?",
  },
  schedule: {
    friendly: "How often should new content go out, and from which date?",
    formal: "Could you please confirm the publishing schedule and start date?",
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
