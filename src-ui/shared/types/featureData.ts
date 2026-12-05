import type { FeatureDef } from "./features";

export const PRIMARY_FEATURE: FeatureDef = {
  id: "remove_bg_basic", label: "Remove Background", description: "Instantly remove image backgrounds",
  icon: "Sparkles", credits: 1, needsInputImage: true, needsPrompt: false, minPlan: "free", badge: "Free"
};

export const STARTER_FEATURES: FeatureDef[] = [
  { id: "crop_resize", label: "Crop and Resize", description: "Resize to any dimension", icon: "Crop", credits: 1, needsInputImage: true, needsPrompt: false, minPlan: "free", needsOutputSize: true },
  { id: "color_background_fill", label: "Color Background", description: "Add a solid color backdrop", icon: "Palette", credits: 1, needsInputImage: true, needsPrompt: false, minPlan: "free", needsColor: true, badge: "Popular" },
  { id: "background_studio", label: "Background Studio", description: "Composite solid, gradient & studio presets", icon: "Palette", credits: 0, needsInputImage: true, needsPrompt: false, minPlan: "free", hasSubScreen: true, badge: "New" },
  { id: "resize_export", label: "Resize & Export", description: "Choose size, format, and export", icon: "Crop", credits: 0, needsInputImage: false, needsPrompt: false, minPlan: "free", hasSubScreen: true },
];

export const PRO_FEATURES: FeatureDef[] = [
  { id: "batch_process", label: "Batch Process", description: "Process multiple images at once", icon: "Copy", credits: 0, needsInputImage: false, needsPrompt: false, minPlan: "free", hasSubScreen: true },
  { id: "ai_background", label: "AI Background", description: "Generate AI scene backgrounds", icon: "Layers", credits: 5, needsInputImage: true, needsPrompt: false, minPlan: "pro", needsOutputSize: true, badge: "New" },
  { id: "ai_shadows", label: "AI Shadows", description: "Add realistic drop shadows", icon: "Sun", credits: 5, needsInputImage: true, needsPrompt: false, minPlan: "pro", needsOutputSize: true },
  { id: "ai_relighting", label: "AI Relighting", description: "Change lighting and mood", icon: "Lightbulb", credits: 5, needsInputImage: true, needsPrompt: false, minPlan: "pro", needsOutputSize: true, badge: "Popular" },
  { id: "ai_upscale", label: "AI Upscale", description: "4× resolution increase", icon: "ZoomIn", credits: 5, needsInputImage: true, needsPrompt: false, minPlan: "pro", maxInputPixels: 1_000_000, badge: "Preview" },
  { id: "ai_image_gen", label: "Image Gen", description: "Generate images from text", icon: "Wand2", credits: 5, needsInputImage: false, needsPrompt: true, minPlan: "pro", badge: "New" },
  { id: "ai_logo_maker", label: "Logo Maker", description: "Generate logos from text", icon: "PenTool", credits: 5, needsInputImage: false, needsPrompt: true, minPlan: "pro" },
];

export const ALL_FEATURES: FeatureDef[] = [PRIMARY_FEATURE, ...STARTER_FEATURES, ...PRO_FEATURES];

export const IMAGE_STUDIO_FEATURES: FeatureDef[] = [
  {
    id: "remove_bg_basic",
    label: "Remove Background",
    description: "Cleanly remove backgrounds from images",
    icon: "Sparkles",
    credits: 1,
    needsInputImage: true,
    needsPrompt: false,
    minPlan: "free",
  },
  {
    id: "batch_process",
    label: "Batch Process",
    description: "Process multiple images at once",
    icon: "Copy",
    credits: 0,
    needsInputImage: false,
    needsPrompt: false,
    minPlan: "free",
    hasSubScreen: true,
  },
  {
    id: "background_studio",
    label: "Background Studio",
    description: "Replace, color or gradient backgrounds",
    icon: "Palette",
    credits: 0,
    needsInputImage: true,
    needsPrompt: false,
    minPlan: "free",
    hasSubScreen: true,
  },
  {
    id: "resize_export",
    label: "Resize & Export",
    description: "Social, ecommerce, presentation sizes",
    icon: "Crop",
    credits: 0,
    needsInputImage: false,
    needsPrompt: false,
    minPlan: "free",
    hasSubScreen: true,
  },
];

export const PLAN_RANK: Record<string, number> = { free: 0, starter: 1, pro: 2 };
export const PLAN_LIMITS: Record<string, number> = { free: 3, starter: 50, pro: 300 };

export function isFeatureUnlocked(feature: FeatureDef, plan: string): boolean {
  return PLAN_RANK[plan] >= PLAN_RANK[feature.minPlan];
}

export const NAMED_COLORS = [
  { name: "white", hex: "#ffffff" }, { name: "black", hex: "#18181b" },
  { name: "red", hex: "#ef4444" }, { name: "blue", hex: "#3b82f6" },
  { name: "green", hex: "#22c55e" }, { name: "yellow", hex: "#eab308" },
  { name: "orange", hex: "#f97316" }, { name: "purple", hex: "#a855f7" },
  { name: "pink", hex: "#ec4899" }, { name: "gray", hex: "#71717a" },
  { name: "brown", hex: "#92400e" },
];

export const CROP_PRESETS = [
  { id: "instagram_post", label: "Instagram Post", width: 1080, height: 1080 },
  { id: "instagram_story", label: "Instagram Story", width: 1080, height: 1920 },
  { id: "facebook_ad", label: "Facebook Ad", width: 1200, height: 628 },
  { id: "amazon_listing", label: "Amazon Listing", width: 1000, height: 1000 },
  { id: "shopify_thumb", label: "Shopify Thumbnail", width: 800, height: 800 },
  { id: "linkedin_banner", label: "LinkedIn Banner", width: 1584, height: 396 },
  { id: "youtube_thumb", label: "YouTube Thumbnail", width: 1280, height: 720 },
  { id: "twitter_post", label: "Twitter/X Post", width: 1200, height: 675 },
];

export const BG_PRESETS = [
  { label: "Studio White",   prompt: "clean white studio background with soft even lighting" },
  { label: "Beach",          prompt: "on a sandy beach with ocean waves and bright sunlight" },
  { label: "Coffee Shop",    prompt: "on the counter of a cozy coffee shop with warm lighting" },
  { label: "Office Desk",    prompt: "on a modern office desk with a laptop and plants" },
  { label: "Marble",         prompt: "on a white marble surface with soft shadows" },
  { label: "Nature",         prompt: "in a lush green garden with soft natural light" },
  { label: "Gradient",       prompt: "clean gradient background, light grey to white" },
  { label: "Kitchen",        prompt: "on a kitchen counter with cooking ingredients nearby" },
];

export const SHADOW_DIRECTIONS = [
  { value: "left",        label: "←", sublabel: "Left" },
  { value: "behindLeft",  label: "↙", sublabel: "Behind Left" },
  { value: "behind",      label: "↓", sublabel: "Behind" },
  { value: "behindRight", label: "↘", sublabel: "Behind Right" },
  { value: "right",       label: "→", sublabel: "Right" },
];

export const SHADOW_MODES = [
  { id: "soft", label: "Soft", desc: "Diffused, natural" },
  { id: "hard", label: "Hard", desc: "Sharp, dramatic" },
];

export const RELIGHTING_MODES = [
  { id: "auto",            label: "Auto",            desc: "AI corrects lighting automatically. Best for most images." },
  { id: "preserve-colors", label: "Preserve Colors",  desc: "Keeps exact product colors. Best for e-commerce photography." },
  { id: "portrait",        label: "Portrait",         desc: "Optimized for faces and people. Softens skin, balances lighting." },
];

export const TOPUP_PACKS = [
  { id: "small" as const, label: "Small", starterCredits: 55, proCredits: 100, starterPrice: "$5", proPrice: "$15", badge: "+10% extra" },
  { id: "medium" as const, label: "Medium", starterCredits: 240, proCredits: 250, starterPrice: "$20", proPrice: "$36", badge: "+20% extra" },
];

export const FAQ_DATA = [
  // PLANS & CREDITS
  {
    category: "Plans & Credits",
    question: "What plans are available?",
    answer: "RemoveBG has two plans:\n• Free: includes 3 credits, so you can try the plugin.\n• Starter: $5 per month for 50 credits.\nIf you need more credits on Starter, you can add a top-up pack."
  },
  {
    category: "Plans & Credits",
    question: "When is a credit used?",
    answer: "A credit is used only when you apply a result to your Figma canvas. If something goes wrong while your image is being processed, no credit is taken."
  },
  {
    category: "Plans & Credits",
    question: "Which credits are used first?",
    answer: "Your monthly Starter credits are always used first. Your top-up credits are used only after your monthly credits run out."
  },
  {
    category: "Plans & Credits",
    question: "Where can I see how many credits I have?",
    answer: "Open the RemoveBG plugin and tap the Account & Settings icon at the top-right of the home screen. Your Account screen shows your plan credits and your top-up credits. Tap Top-Up Credits to see each pack you bought, with its purchase date, credits left and the date it's valid till."
  },

  // TOP-UPS
  {
    category: "Top-ups",
    question: "What top-up packs can I buy?",
    answer: "There are two top-up packs, and both include bonus credits:\n• Small: $5 for 55 credits (50 credits + 10% extra)\n• Medium: $20 for 240 credits (200 credits + 20% extra)\nTop-ups are one-time purchases. They do not renew automatically."
  },
  {
    category: "Top-ups",
    question: "Can I buy a top-up without a Starter plan?",
    answer: "No. Top-ups are add-ons to the Starter plan, so you need an active Starter plan before you can buy one. If you have cancelled Starter and are waiting for it to end, please reactivate your subscription first to buy a top-up."
  },
  {
    category: "Top-ups",
    question: "Can I buy more than one top-up pack?",
    answer: "Yes. You can buy as many packs as you need while your Starter plan is active. Each pack has its own 60-day validity, counted from the day you bought it."
  },
  {
    category: "Top-ups",
    question: "How long are my top-up credits valid?",
    answer: "Top-up credits are valid for 60 days from the date you buy the pack, and they can be used only while your Starter plan is active. Any credits from a pack that are still unused after 60 days expire."
  },
  {
    category: "Top-ups",
    question: "My Starter plan ended but I still have top-up credits. What happens to them?",
    answer: "Your top-up credits are frozen. They are kept safe in your account, but you can't use them while you don't have an active Starter plan. While they are frozen, their 60 days stop counting. When you subscribe to Starter again, they unlock right away with the days they had left."
  },

  // PAYMENTS & BILLING
  {
    category: "Payments & Billing",
    question: "Why does my bank statement show \"Dodo Payments\" instead of Explified or RemoveBG?",
    answer: "Dodo Payments is our payment processor and handles all transactions on our behalf. When you subscribe to Starter or buy a top-up pack, the charge on your bank statement will appear as \"Dodo Payments\". This is completely normal and confirms your payment was processed successfully. For any questions, contact us at support@explified.com and we'll help you directly."
  },
  {
    category: "Payments & Billing",
    question: "What payment methods are accepted?",
    answer: "We accept all major credit and debit cards (Visa, Mastercard, American Express) as well as PayPal where available. Payment options are displayed at checkout."
  },
  {
    category: "Payments & Billing",
    question: "Will I be charged automatically every month?",
    answer: "Your Starter plan renews automatically at the end of each billing cycle, and you'll receive a receipt each time a renewal is processed. Top-up packs are one-time purchases and are never charged again automatically. You can cancel your Starter plan at any time from inside the plugin to stop future charges. The steps are in \"How do I cancel my subscription?\""
  },
  {
    category: "Payments & Billing",
    question: "Where can I find my invoices?",
    answer: "In the plugin, open Account & Settings and tap Manage Billing & Invoice. In the window that opens, tap Manage Invoices & Billing. This opens the Dodo Payments billing portal in your browser, where you can see and download your invoices."
  },
  {
    category: "Payments & Billing",
    question: "I was charged but I didn't mean to renew. What should I do?",
    answer: "Email us at support@explified.com within 14 days of the charge with your registered email address and the date of the charge. If it's your first-ever subscription payment, you're covered by our 14-day money-back guarantee. If it's a renewal charge, contact us and we'll review your case."
  },

  // REFUNDS
  {
    category: "Refunds",
    question: "Do you offer refunds?",
    answer: "Yes. We offer a 14-day money-back guarantee on your first subscription purchase. If you're not satisfied, email support@explified.com within 14 days of your purchase and we'll process a full refund, no questions asked. After the 14-day window, payments are final."
  },
  {
    category: "Refunds",
    question: "I've used some credits. Can I still get a refund?",
    answer: "Credits represent delivered service. Each feature you run processes a real image using our AI provider. Once credits have been used, those specific credits are non-refundable. However, if you're within your 14-day window, contact us at support@explified.com and we'll discuss your situation fairly."
  },
  {
    category: "Refunds",
    question: "I bought a top-up pack. Can I get a refund on that?",
    answer: "Top-up packs are non-refundable once any credits from the pack have been used. Unused top-up credits stay in your account for 60 days from purchase and can be used while your Starter plan is active."
  },
  {
    category: "Refunds",
    question: "How long does a refund take?",
    answer: "Once approved, refunds are processed within 1–3 business days on our end. Depending on your bank or card provider, it may take an additional 5–10 business days to appear on your statement."
  },
  {
    category: "Refunds",
    question: "I requested a refund. How will I know it was approved?",
    answer: "We'll reply to your email once your refund has been approved and processed. If you don't hear from us within 3 business days of your request, please follow up at support@explified.com."
  },

  // CANCELLATION
  {
    category: "Cancellation",
    question: "How do I cancel my subscription?",
    answer: "You can cancel right inside the plugin:\n1. Open the RemoveBG plugin in Figma.\n2. Tap the Account & Settings icon at the top-right of the home screen.\n3. Tap Manage Billing & Invoice.\n4. In the window that opens, tap Cancel Subscription.\n5. Confirm that you want to cancel.\nYou can also email support@explified.com and we'll cancel it for you."
  },
  {
    category: "Cancellation",
    question: "If I cancel, do I lose access immediately?",
    answer: "No. When you cancel, your Starter plan remains active until the end of your current billing period. You keep full access to all features and your remaining credits until that date. The plugin shows your plan as \"Cancelling\", with the date your access ends."
  },
  {
    category: "Cancellation",
    question: "I cancelled but the plugin still shows my plan as active. Is that normal?",
    answer: "Yes, completely normal. Cancellation takes effect at the end of your current billing period, not immediately. Until that date, you have full access to everything. After that date, your account moves to the Free plan automatically with no further charges."
  },
  {
    category: "Cancellation",
    question: "Can I get a refund for the remaining days after I cancel?",
    answer: "Cancellation stops future charges but does not generate a refund for the remaining days in your current billing cycle. You retain full access until the end of that period, so the service is still being delivered during that time."
  },
  {
    category: "Cancellation",
    question: "What happens to my top-up credits if I cancel?",
    answer: "Nothing changes until your Starter plan ends, so you can keep using your top-up credits until then. Once your plan ends, your top-up credits are frozen. They are kept safe and their days stop counting. When you subscribe to Starter again, they unlock right away with the days they had left."
  },
  {
    category: "Cancellation",
    question: "I cancelled by mistake. Can I undo it?",
    answer: "Yes, as long as you haven't reached the cancellation date yet. To reactivate your plan:\n1. Open the RemoveBG plugin in Figma.\n2. Tap the Account & Settings icon at the top-right of the home screen.\n3. Tap Manage Billing & Invoice.\n4. In the window that opens, tap Reactivate Subscription.\nYour Starter plan continues as before. If your access has already ended, simply subscribe to Starter again."
  },

  // CONTACT & SUPPORT
  {
    category: "Contact & Support",
    question: "How do I contact support?",
    answer: "Email us at support@explified.com with your registered email address, a description of your issue, and a screenshot of the issue. We respond within 2 business days. For billing questions, please include the date of the charge and the email address associated with your account so we can look it up quickly."
  },
  {
    category: "Contact & Support",
    question: "What information should I include when emailing support?",
    answer: "For the fastest response, include:\n1. Your registered email address\n2. The date of the charge or issue\n3. A brief description of what happened\n4. A screenshot of your issue (required)\nFor refund requests, also include your reason. The screenshot lets us see exactly what you are seeing, so we can fix the problem faster. We'll confirm receipt and follow up within 2 business days."
  },

  // PRIVACY & DATA
  {
    category: "Privacy & Data",
    question: "What data does the RemoveBG plugin collect?",
    answer: "When you open the RemoveBG plugin in Figma, we automatically collect your Figma user ID and display name to create and manage your account. This information is provided directly by Figma. We do not ask you to log in or create a separate account. Your Figma user ID does not include your email address or any other personal information unless you provide it during checkout."
  },
  {
    category: "Privacy & Data",
    question: "Why do you need my Figma user ID?",
    answer: "Your Figma user ID is how we identify your account within our system. It allows us to track your credit balance, top-up packs, subscription status, and usage history, all without requiring a separate username or password. This is the standard approach used by Figma plugins and is explicitly permitted by Figma's plugin API."
  },
  {
    category: "Privacy & Data",
    question: "Is my Figma user ID linked to my personal information?",
    answer: "Your Figma user ID and display name are stored in our database solely to operate the RemoveBG service. We do not sell, share, or use this information for any purpose other than managing your account. Your email address is only collected if you provide it during checkout via Dodo Payments, our payment processor, and is used for billing and receipt purposes only."
  },
  {
    category: "Privacy & Data",
    question: "What happens to my data if I stop using the plugin?",
    answer: "Your account data (Figma user ID, credit balance, top-up purchase history, subscription history) is retained in our systems for as long as your account exists. If you would like your data deleted, email support@explified.com and we will remove your account and associated data within 30 days, in accordance with applicable data protection regulations including GDPR."
  },
  {
    category: "Privacy & Data",
    question: "Is my image data stored when I use a feature?",
    answer: "Images you process through the RemoveBG plugin are sent to Photoroom, our AI image processing provider, solely to perform the requested operation. We do not store your images on our servers. Photoroom's own data handling policies apply to images processed through their API. Usage logs (feature name, credit cost, success/failure status) are retained for account management and support purposes only."
  },
  {
    category: "Privacy & Data",
    question: "How do I request deletion of my personal data?",
    answer: "Email support@explified.com from the email address associated with your account, stating that you wish to delete your account and personal data. We will process your request within 30 days and confirm by email when complete. Note that deleting your account will permanently remove your credit balance, any top-up credits, and your subscription history, and cannot be undone."
  }
];
