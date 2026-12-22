// Who is in the bed. Everything about a patient comes from one number (`who`), so the ward, the archive,
// friends and other devices all show the same person without saving a profile.
const men = ["Adam", "Omar", "Youssef", "Karim", "Hassan", "Ziad", "Tarek", "Mostafa", "Amr", "Khaled", "Sherif", "Mahmoud", "Ali", "Hany", "Seif", "Marwan", "Bassem", "Fady", "Ramy", "Nabil", "Ibrahim", "Sami", "Walid", "Yassin"];
const women = ["Nour", "Mariam", "Salma", "Farida", "Hana", "Laila", "Aya", "Yasmin", "Dina", "Habiba", "Malak", "Rana", "Sara", "Jana", "Nada", "Heba", "Amina", "Reem", "Mona", "Nadine", "Shahd", "Judy", "Rahma", "Zeina"];
const families = ["Hassan", "Salem", "Fathy", "Mansour", "Abdelrahman", "Farouk", "Gamal", "Naguib", "Shawky", "Ezzat", "Hamdy", "Kamal", "Sabry", "Lotfy", "Rashad", "Anwar", "Tawfik", "Zaki", "Helmy", "Badawy", "Saad", "Mounir", "Refaat", "Wahba"];
export const illnesses = ["Pneumonia", "Iron deficiency anemia", "Acute appendicitis", "Dengue fever", "Kidney infection", "Severe dehydration", "Asthma attack", "Typhoid fever", "Bleeding peptic ulcer", "Sickle cell crisis", "Diabetic ketoacidosis", "Acute pancreatitis", "Gallbladder infection", "Fractured femur"];
export const hairs = ["black", "brown", "blonde", "ginger", "silver"] as const;
export const bloods = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"];
export type Sex = "male" | "female";
export type Person = { name: string; first: string; sex: Sex; hair: (typeof hairs)[number]; age: number; illness: string; blood: string };

/** The two patients from before patients were random (records without `who`). */
const classic: Person[] = [
  { name: "Adam Hassan", first: "Adam", sex: "male", hair: "black", age: 24, illness: "Pneumonia", blood: "O+" },
  { name: "Nour Salem", first: "Nour", sex: "female", hair: "brown", age: 22, illness: "Iron deficiency anemia", blood: "A+" },
];
export const randomWho = () => Math.floor(Math.random() * 2 ** 31);

export function person({ patient, who }: { patient: number; who?: number }): Person {
  if (who === undefined) return classic[patient % classic.length];
  let s = who; // small fixed generator (mulberry32): the same number always gives the same person
  const pick = <T,>(list: readonly T[]): T => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return list[((t ^ (t >>> 14)) >>> 0) % list.length];
  };
  const sex = pick(["male", "female"] as const), first = pick(sex === "male" ? men : women);
  return {
    sex, first, name: `${first} ${pick(families)}`, hair: pick(hairs), age: 17 + pick([...Array(24).keys()]),
    illness: pick(illnesses), blood: pick(["O+", "O+", "O-", "A+", "A+", "A-", "B+", "B-", "AB+", "AB-"]),
  };
}

const OWN: Record<Sex, string> = { male: "black", female: "brown" }; // the hair colour drawn in the picture itself
/** The pictures of a patient, bottom to top: the body, then the hair colour if it is not the drawn one (scripts/hair-art.py). */
export const portrait = (p: Pick<Person, "sex" | "hair">, mood: string) =>
  [`/hospital/${p.sex}_${mood}.webp`, ...(p.hair === OWN[p.sex] ? [] : [`/hospital/hair/${p.sex}_${mood}_${p.hair}.webp`])];

type Lines = readonly string[];
/** What patients say by condition: `call` before today's visit, `reply` when tapped, `idle` now and then. */
export const lines: Record<"Healthy" | "Tired" | "Weak" | "Critical" | "Recovered", { call: Lines; reply: Lines; idle: Lines }> = {
  Healthy: {
    call: ["Good morning, doctor. Tap me to check in.", "Doctor, are you there? It's time for my round.", "I saved you a smile for today's visit.", "New day, doctor. How do I look?", "I slept well. Come and check on me."],
    reply: ["I'm fine now, doctor. You can get back to your work.", "Feeling great today. Thank you for coming!", "My chart looks good, right?", "You always come on time. That helps a lot.", "Go and study, doctor. I'm in good hands."],
    idle: ["The food here is not bad at all.", "Is that my chart? I can't read your handwriting.", "I told my family about you, doctor.", "What are you studying today?", "I can hear the birds outside."],
  },
  Tired: {
    call: ["Doctor? I missed you. I feel tired.", "You didn't come yesterday. Is everything okay?", "I waited for you all day yesterday.", "My head feels heavy today, doctor."],
    reply: ["I feel a bit tired, doctor. Please don't stay away too long.", "Better now that you're here.", "One focus session from you and I'll be up again.", "I was worried you forgot me."],
    idle: ["I think I'll rest my eyes a little.", "Could I have some water?", "The nights are long here.", "I'm a little dizzy."],
  },
  Weak: {
    call: ["Doctor, I'm getting weak. Please come and see me.", "It has been days, doctor. I can't sit up anymore.", "I'm not feeling well at all.", "Please, doctor, I need you today."],
    reply: ["I'm getting weak, doctor. A focus session would really help me.", "Thank you for coming back. Please stay with me.", "It hurts less when you are here.", "I need treatment, doctor."],
    idle: ["I'm so cold.", "I can't feel my hands well.", "Will I get better, doctor?", "Everything looks blurry."],
  },
  Critical: {
    call: ["Doctor, please come. One more day without you and I won't make it.", "Help me, doctor. I'm scared.", "I can hardly breathe.", "Please hurry, doctor."],
    reply: ["Doctor, I'm in a bad way. Please don't leave me today.", "You came. Please treat me now.", "Don't give up on me, doctor.", "I'm holding on because of you."],
    idle: ["It's hard to breathe.", "Tell my family I love them.", "Please stay.", "So tired."],
  },
  Recovered: {
    call: ["Doctor, I'm all better. Come say goodbye.", "My bag is packed, doctor!", "I can go home today, right?"],
    reply: ["Thank you, doctor! I'm ready to go home.", "I will never forget what you did for me.", "You will be a great doctor. You already are."],
    idle: ["Home at last!", "I can't wait to see my family.", "I'll send you a postcard."],
  },
};
