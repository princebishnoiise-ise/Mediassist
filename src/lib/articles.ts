export type Article = {
  slug: string;
  title: string;
  category: string;
  summary: string;
  readMinutes: number;
  guide: {
    symptoms: string[];
    whenToSeeDoctor: string[];
    prevention: string[];
  };
  body: { heading: string; paragraphs: string[] }[];
  sources: { name: string; url: string }[];
};

export const ARTICLE_CATEGORIES = [
  "All",
  "Diabetes",
  "Hypertension",
  "Seasonal Flu",
  "Heart Health",
  "Mental Wellness",
  "Nutrition",
];

export const articles: Article[] = [
  {
    slug: "understanding-type-2-diabetes",
    title: "Understanding Type 2 Diabetes: Prevention and Daily Care",
    category: "Diabetes",
    summary:
      "How insulin resistance develops, warning signs, and lifestyle steps recommended by WHO and ICMR for people in India.",
    readMinutes: 7,
    guide: {
      symptoms: ["Increased thirst and frequent urination", "Unexplained weight loss or fatigue", "Blurred vision or slow-healing wounds"],
      whenToSeeDoctor: ["Arrange a check-up for persistent symptoms or if you have risk factors such as family history.", "Seek urgent care for confusion, vomiting, severe dehydration, or difficulty breathing."],
      prevention: ["Choose a varied diet with vegetables, pulses, and whole grains.", "Build regular physical activity into your week and avoid tobacco.", "Ask a clinician whether screening is right for you."],
    },
    body: [
      {
        heading: "What is type 2 diabetes?",
        paragraphs: [
          "Type 2 diabetes occurs when the body does not use insulin well, causing blood glucose to stay high. It is the most common form of diabetes worldwide and is closely linked to weight, physical activity, family history, and diet.",
          "The World Health Organization notes that diabetes can lead to heart disease, kidney damage, nerve problems, and vision loss if it is not identified and managed early.",
        ],
      },
      {
        heading: "Common signs",
        paragraphs: [
          "Typical symptoms include increased thirst, frequent urination, unexplained weight loss, tiredness, blurred vision, and slow-healing wounds. Some people have no symptoms until a routine blood test.",
          "This article is educational only. Persistent symptoms should be reviewed by a qualified clinician. Do not start, stop, or change medicines based on online information.",
        ],
      },
      {
        heading: "Prevention and self-care",
        paragraphs: [
          "WHO and ICMR emphasise a balanced plate (vegetables, whole grains, pulses, limited refined sugar), regular movement, healthy body weight, not using tobacco, and periodic screening if you have risk factors such as family history or hypertension.",
          "If you already live with diabetes, work with a doctor on a personalised plan that may include diet, activity, glucose monitoring, and prescribed treatment.",
        ],
      },
    ],
    sources: [
      { name: "WHO — Diabetes fact sheet", url: "https://www.who.int/news-room/fact-sheets/detail/diabetes" },
      { name: "ICMR — Diabetes guidelines", url: "https://www.icmr.gov.in/" },
      { name: "CDC — Type 2 diabetes", url: "https://www.cdc.gov/diabetes/about/about-type-2-diabetes.html" },
      { name: "Mayo Clinic — Type 2 diabetes", url: "https://www.mayoclinic.org/diseases-conditions/type-2-diabetes/symptoms-causes/syc-20351194" },
    ],
  },
  {
    slug: "hypertension-silent-risk",
    title: "Hypertension: The Silent Risk You Can Measure",
    category: "Hypertension",
    summary:
      "Why high blood pressure often has no symptoms, when to get checked, and everyday habits that support heart and kidney health.",
    readMinutes: 6,
    guide: {
      symptoms: ["High blood pressure often has no noticeable symptoms.", "A measurement with a validated cuff is the only way to know your blood pressure."],
      whenToSeeDoctor: ["Discuss repeated high readings with a clinician.", "Get emergency help for very high readings with chest pain, severe breathlessness, sudden weakness, or confusion."],
      prevention: ["Limit excess salt and highly processed foods.", "Stay active, avoid tobacco, and take prescribed medicines as directed.", "Keep a blood-pressure log if your clinician recommends it."],
    },
    body: [
      {
        heading: "Why it is called silent",
        paragraphs: [
          "Hypertension is high blood pressure. Many people feel well until complications appear, which is why routine measurement matters—especially after age 40, in pregnancy, or if diabetes, kidney disease, or family history is present.",
          "WHO estimates that hypertension is a leading cause of premature death. Uncontrolled high blood pressure raises the risk of stroke, heart attack, and kidney disease.",
        ],
      },
      {
        heading: "What you can do",
        paragraphs: [
          "Reduce extra salt, limit processed foods, stay physically active, maintain a healthy weight, avoid tobacco, and limit alcohol. Home BP logs can help a clinician interpret your numbers.",
          "Never self-prescribe blood-pressure medicines. If readings are very high, you have chest pain, sudden weakness, or severe headache, seek emergency care (108 / 112 in India).",
        ],
      },
    ],
    sources: [
      { name: "WHO — Hypertension", url: "https://www.who.int/news-room/fact-sheets/detail/hypertension" },
      { name: "CDC — High blood pressure", url: "https://www.cdc.gov/high-blood-pressure/about/index.html" },
      { name: "Mayo Clinic — High blood pressure", url: "https://www.mayoclinic.org/diseases-conditions/high-blood-pressure/symptoms-causes/syc-20373410" },
    ],
  },
  {
    slug: "seasonal-flu-india",
    title: "Seasonal Flu: Rest, Hygiene, and When to See a Doctor",
    category: "Seasonal Flu",
    summary:
      "How influenza spreads, how it differs from a common cold, and red-flag symptoms that need medical attention.",
    readMinutes: 5,
    guide: {
      symptoms: ["Sudden fever or chills, cough, sore throat, body aches, and fatigue.", "Symptoms can be milder or less typical in some people."],
      whenToSeeDoctor: ["Get prompt advice for difficulty breathing, chest pain, confusion, dehydration, or worsening symptoms.", "Contact a clinician early if you are pregnant, very young, older, or have a chronic condition."],
      prevention: ["Wash hands and cover coughs and sneezes.", "Stay home while ill and follow local advice about seasonal vaccination.", "Improve indoor ventilation where possible."],
    },
    body: [
      {
        heading: "Flu versus a cold",
        paragraphs: [
          "Influenza often starts suddenly with fever, body aches, dry cough, sore throat, and fatigue. A common cold is usually milder and more gradual. Both are viral; antibiotics do not treat viruses.",
          "CDC and WHO recommend hand hygiene, covering coughs, staying home when unwell, and annual vaccination for groups recommended by local public-health guidance.",
        ],
      },
      {
        heading: "When to get help",
        paragraphs: [
          "See a clinician promptly if breathing is difficult, fever lasts several days, you have chest pain, confusion, or you are in a higher-risk group (infants, older adults, pregnancy, chronic lung or heart disease, diabetes).",
          "This platform cannot diagnose flu or prescribe antivirals. Use Find Doctors if symptoms persist or worsen.",
        ],
      },
    ],
    sources: [
      { name: "WHO — Influenza (seasonal)", url: "https://www.who.int/news-room/fact-sheets/detail/influenza-(seasonal)" },
      { name: "CDC — Flu", url: "https://www.cdc.gov/flu/index.html" },
      { name: "Mayo Clinic — Influenza", url: "https://www.mayoclinic.org/diseases-conditions/flu/symptoms-causes/syc-20351719" },
    ],
  },
  {
    slug: "heart-health-everyday",
    title: "Heart Health: Everyday Habits That Protect You",
    category: "Heart Health",
    summary:
      "A practical overview of cardiovascular risk factors and lifestyle steps endorsed by global heart-health authorities.",
    readMinutes: 6,
    guide: {
      symptoms: ["Heart disease may have no early symptoms.", "Possible warning signs include chest discomfort, unusual breathlessness, or palpitations."],
      whenToSeeDoctor: ["Seek emergency care for new chest pressure, fainting, or sudden severe breathlessness.", "Arrange a check-up to review blood pressure, cholesterol, glucose, and personal risk."],
      prevention: ["Avoid tobacco and aim for regular moderate activity.", "Choose meals rich in vegetables, fruit, pulses, and whole grains.", "Follow up on risk factors and take prescribed treatments consistently."],
    },
    body: [
      {
        heading: "Know your numbers",
        paragraphs: [
          "Blood pressure, blood glucose, cholesterol, body weight, and tobacco use are major drivers of heart disease. Regular check-ups help detect problems before symptoms appear.",
          "Chest pain, sudden breathlessness, pain radiating to the arm or jaw, or fainting are emergency signs. Call 108 / 112 immediately.",
        ],
      },
      {
        heading: "Protective habits",
        paragraphs: [
          "WHO recommends at least 150 minutes of moderate activity a week for adults, a diet rich in vegetables, fruits, whole grains and pulses, limited trans fats and added sugar, and no tobacco.",
          "Sleep, stress management, and taking prescribed medicines as directed also support heart health. Discuss personal targets with a cardiologist or physician.",
        ],
      },
    ],
    sources: [
      { name: "WHO — Cardiovascular diseases", url: "https://www.who.int/news-room/fact-sheets/detail/cardiovascular-diseases-(cvds)" },
      { name: "CDC — Heart disease", url: "https://www.cdc.gov/heart-disease/about/index.html" },
      { name: "Mayo Clinic — Heart disease", url: "https://www.mayoclinic.org/diseases-conditions/heart-disease/symptoms-causes/syc-20353118" },
    ],
  },
  {
    slug: "mental-wellness-basics",
    title: "Mental Wellness: Stress, Sleep, and Asking for Help",
    category: "Mental Wellness",
    summary:
      "Evidence-informed ways to support mood and sleep, plus clear guidance on when to reach a professional.",
    readMinutes: 6,
    guide: {
      symptoms: ["Stress may affect sleep, concentration, mood, or daily routines.", "Persistent anxiety, low mood, or withdrawal can be signs that support may help."],
      whenToSeeDoctor: ["Talk to a health professional if symptoms persist, worsen, or disrupt daily life.", "If you may harm yourself or someone else, contact emergency services or a trusted person now."],
      prevention: ["Keep regular sleep and activity routines where possible.", "Stay connected with supportive people and take breaks from stressful tasks.", "Seek professional support early when coping becomes difficult."],
    },
    body: [
      {
        heading: "Mental health is health",
        paragraphs: [
          "Anxiety, low mood, and burnout are common. WHO recognises mental health as essential to overall well-being. Talking to trusted people, regular routines, daylight, movement, and sleep hygiene can help many people.",
          "This is not a crisis line or a substitute for therapy. If you have thoughts of harming yourself, contact local emergency services (112) or a trusted person immediately.",
        ],
      },
      {
        heading: "When to see a professional",
        paragraphs: [
          "Seek help if worry, sadness, or sleep problems last more than two weeks, interfere with work or relationships, or if you notice panic attacks, substance use, or withdrawal from daily life.",
          "A psychiatrist or psychologist can assess you properly. Use Video Consult if travelling to clinic is difficult.",
        ],
      },
    ],
    sources: [
      { name: "WHO — Mental health", url: "https://www.who.int/news-room/fact-sheets/detail/mental-health-strengthening-our-response" },
      { name: "CDC — Mental health", url: "https://www.cdc.gov/mentalhealth/index.htm" },
      { name: "Mayo Clinic — Mental health", url: "https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/mental-health/art-20044098" },
    ],
  },
  {
    slug: "nutrition-balanced-indian-plate",
    title: "Nutrition: Building a Balanced Indian Plate",
    category: "Nutrition",
    summary:
      "How to think about portions, protein, fibre, and hydration using everyday Indian foods, with links to ICMR and WHO guidance.",
    readMinutes: 7,
    guide: {
      symptoms: ["Nutrition needs vary; persistent fatigue or unintended weight changes can have many causes.", "Food allergies and intolerances may cause symptoms that need assessment."],
      whenToSeeDoctor: ["Consult a clinician for persistent digestive symptoms, unexplained weight loss, or difficulty swallowing.", "Ask for tailored advice if you have diabetes, kidney disease, pregnancy, or food allergies."],
      prevention: ["Choose varied foods such as vegetables, fruit, pulses, whole grains, and suitable protein.", "Drink fluids regularly and limit highly processed foods and sugary drinks.", "Avoid restrictive diets without advice from a qualified professional."],
    },
    body: [
      {
        heading: "Balance over restriction",
        paragraphs: [
          "A helpful plate is half vegetables and fruit, a quarter whole grains or millets, and a quarter protein (dal, curd, eggs, fish, paneer, or other sources you eat). ICMR dietary guidelines emphasise diversity and limiting ultra-processed snacks.",
          "Hydration, cooking oils in moderation, and reducing sugary drinks support metabolic health. Individual needs vary with age, pregnancy, illness, and activity.",
        ],
      },
      {
        heading: "Special situations",
        paragraphs: [
          "People with diabetes, kidney disease, or food allergies need personalised advice. Nutrition articles cannot replace a registered dietitian or physician.",
          "If you have unexplained weight loss, difficulty swallowing, or persistent digestive symptoms, book an in-clinic visit.",
        ],
      },
    ],
    sources: [
      { name: "ICMR-NIN Dietary Guidelines", url: "https://www.nin.res.in/" },
      { name: "WHO — Healthy diet", url: "https://www.who.int/news-room/fact-sheets/detail/healthy-diet" },
      { name: "CDC — Nutrition", url: "https://www.cdc.gov/nutrition/index.html" },
    ],
  },
];

export const MEDICAL_AUTHORITIES = [
  { name: "WHO", description: "Global health guidance", url: "https://www.who.int/health-topics" },
  { name: "CDC", description: "Public health information", url: "https://www.cdc.gov/health-topics.html" },
  { name: "Mayo Clinic", description: "Condition guides and care information", url: "https://www.mayoclinic.org/diseases-conditions" },
  { name: "ICMR", description: "Indian Council of Medical Research", url: "https://www.icmr.gov.in/" },
];

export function getArticle(slug: string) {
  return articles.find((a) => a.slug === slug);
}
