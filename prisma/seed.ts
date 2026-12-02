import type { Prisma, PrismaClient } from "@prisma/client";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CLINIC_TIMES = ["09:00 AM", "10:30 AM", "12:00 PM", "02:00 PM", "04:00 PM", "05:30 PM"];
const VIDEO_TIMES = ["09:30 AM", "11:00 AM", "01:00 PM", "03:00 PM", "06:00 PM", "07:30 PM"];
const ONE_TIME_VIDEO_DAY = "2026-12-03";
const ONE_TIME_VIDEO_TIMES = ["01:00 PM", "02:00 PM", "03:00 PM", "04:00 PM"];

const doctors = [
  {
    name: "Dr. Ananya Sharma",
    specialty: "General Physician",
    hospital: "Apollo Clinic Indiranagar",
    city: "Bengaluru",
    locality: "Indiranagar",
    address: "100 Feet Rd, Indiranagar, Bengaluru 560038",
    phone: "+91 80 4123 4501",
    email: "ananya.sharma@apolloclinic.in",
    fee: 700,
    videoAvailable: true,
    experienceYrs: 12,
  },
  {
    name: "Dr. Rohan Iyer",
    specialty: "Cardiologist",
    hospital: "Manipal Hospital Koramangala",
    city: "Bengaluru",
    locality: "Koramangala",
    address: "98, HAL Airport Rd, Koramangala, Bengaluru 560034",
    phone: "+91 80 2502 4444",
    email: "rohan.iyer@manipalhospitals.com",
    fee: 1200,
    videoAvailable: true,
    experienceYrs: 16,
  },
  {
    name: "Dr. Priya Nair",
    specialty: "Endocrinologist",
    hospital: "Fortis Hospital Bannerghatta",
    city: "Bengaluru",
    locality: "Bannerghatta",
    address: "154/9, Bannerghatta Rd, Bengaluru 560076",
    phone: "+91 80 6621 4444",
    email: "priya.nair@fortishealthcare.com",
    fee: 1100,
    videoAvailable: true,
    experienceYrs: 14,
  },
  {
    name: "Dr. Vikram Reddy",
    specialty: "Orthopaedic Surgeon",
    hospital: "Narayana Health Whitefield",
    city: "Bengaluru",
    locality: "Whitefield",
    address: "ITPL Main Rd, Whitefield, Bengaluru 560066",
    phone: "+91 80 7122 2222",
    email: "vikram.reddy@narayanahealth.org",
    fee: 900,
    videoAvailable: false,
    experienceYrs: 18,
  },
  {
    name: "Dr. Meera Joshi",
    specialty: "Dermatologist",
    hospital: "Lilavati Hospital Bandra",
    city: "Mumbai",
    locality: "Bandra",
    address: "A-791, Bandra Reclamation, Bandra West, Mumbai 400050",
    phone: "+91 22 2675 1000",
    email: "meera.joshi@lilavatihospital.com",
    fee: 1500,
    videoAvailable: true,
    experienceYrs: 15,
  },
  {
    name: "Dr. Arjun Desai",
    specialty: "Pulmonologist",
    hospital: "Kokilaben Dhirubhai Ambani Hospital",
    city: "Mumbai",
    locality: "Andheri",
    address: "Rao Saheb Achutrao Patwardhan Marg, Andheri West, Mumbai 400053",
    phone: "+91 22 4269 6969",
    email: "arjun.desai@kokilabenhospital.com",
    fee: 1400,
    videoAvailable: true,
    experienceYrs: 20,
  },
  {
    name: "Dr. Sneha Kapoor",
    specialty: "Paediatrician",
    hospital: "Hinduja Hospital Mahim",
    city: "Mumbai",
    locality: "Mahim",
    address: "Veer Savarkar Marg, Mahim, Mumbai 400016",
    phone: "+91 22 2445 1515",
    email: "sneha.kapoor@hindujahospital.com",
    fee: 900,
    videoAvailable: true,
    experienceYrs: 11,
  },
  {
    name: "Dr. Kabir Malhotra",
    specialty: "Neurologist",
    hospital: "Max Super Speciality Hospital Saket",
    city: "Delhi",
    locality: "Saket",
    address: "1, Press Enclave Rd, Saket, New Delhi 110017",
    phone: "+91 11 2651 5050",
    email: "kabir.malhotra@maxhealthcare.com",
    fee: 1600,
    videoAvailable: true,
    experienceYrs: 19,
  },
  {
    name: "Dr. Aisha Khan",
    specialty: "Gynaecologist",
    hospital: "AIIMS-affiliated Clinic Hauz Khas",
    city: "Delhi",
    locality: "Hauz Khas",
    address: "Aurobindo Marg, Hauz Khas, New Delhi 110016",
    phone: "+91 11 4175 8800",
    email: "aisha.khan@delhiwomensclinic.in",
    fee: 1000,
    videoAvailable: true,
    experienceYrs: 13,
  },
  {
    name: "Dr. Rahul Verma",
    specialty: "General Physician",
    hospital: "Apollo Spectra Greater Kailash",
    city: "Delhi",
    locality: "Greater Kailash",
    address: "R-2, Greater Kailash I, New Delhi 110048",
    phone: "+91 11 4100 5050",
    email: "rahul.verma@apollospectra.com",
    fee: 800,
    videoAvailable: true,
    experienceYrs: 10,
  },
  {
    name: "Dr. Lakshmi Rao",
    specialty: "Diabetologist",
    hospital: "Yashoda Hospitals Somajiguda",
    city: "Hyderabad",
    locality: "Somajiguda",
    address: "Raj Bhavan Rd, Somajiguda, Hyderabad 500082",
    phone: "+91 40 4567 4567",
    email: "lakshmi.rao@yashodahospitals.com",
    fee: 850,
    videoAvailable: true,
    experienceYrs: 17,
  },
  {
    name: "Dr. Sameer Patel",
    specialty: "ENT Specialist",
    hospital: "Continental Hospitals Gachibowli",
    city: "Hyderabad",
    locality: "Gachibowli",
    address: "Plot No. 3, Road No. 2, IT & Financial District, Gachibowli 500035",
    phone: "+91 40 6700 0000",
    email: "sameer.patel@continentalhospitals.com",
    fee: 750,
    videoAvailable: false,
    experienceYrs: 9,
  },
  {
    name: "Dr. Nandini Krishnan",
    specialty: "Psychiatrist",
    hospital: "Apollo Hospitals Greams Road",
    city: "Chennai",
    locality: "Greams Road",
    address: "21, Greams Lane, Off Greams Road, Chennai 600006",
    phone: "+91 44 2829 3333",
    email: "nandini.krishnan@apollohospitals.com",
    fee: 1300,
    videoAvailable: true,
    experienceYrs: 14,
  },
  {
    name: "Dr. Suresh Menon",
    specialty: "Gastroenterologist",
    hospital: "MIOT International Manapakkam",
    city: "Chennai",
    locality: "Manapakkam",
    address: "4/112, Mount Poonamallee Rd, Manapakkam, Chennai 600089",
    phone: "+91 44 4200 2288",
    email: "suresh.menon@miotinternational.com",
    fee: 1100,
    videoAvailable: true,
    experienceYrs: 21,
  },
  {
    name: "Dr. Kavya Hegde",
    specialty: "General Physician",
    hospital: "Cloudnine Hospital Koramangala",
    city: "Bengaluru",
    locality: "Koramangala",
    address: "1533, 9th Main, 3rd Block, Koramangala, Bengaluru 560034",
    phone: "+91 80 4199 9999",
    email: "kavya.hegde@cloudninecare.com",
    fee: 650,
    videoAvailable: true,
    experienceYrs: 8,
  },
].map((doctor, index) => ({
  ...doctor,
  hospital: `MediAssist Demo Clinic · ${doctor.city}`,
  address: `Sample address, ${doctor.locality}, ${doctor.city}`,
  phone: "00000 00000",
  email: `demo-doctor-${index + 1}@mediassist.example`,
}));

const COVERAGE_SPECIALTIES = [
  "General Physician",
  "Cardiologist",
  "Endocrinologist",
  "Orthopaedic Surgeon",
  "Dermatologist",
  "Pulmonologist",
  "Paediatrician",
  "Neurologist",
  "Gynaecologist",
  "Diabetologist",
  "ENT Specialist",
  "Psychiatrist",
  "Gastroenterologist",
];

const CITY_PROFILES = [
  {
    city: "Bengaluru",
    stdCode: "80",
    postalCode: "560038",
    roads: ["100 Feet Road", "CMH Road", "Old Airport Road"],
    localities: ["Indiranagar", "Koramangala", "Whitefield"],
    names: [
      "Dr. Divya Menon", "Dr. Aditya Rao", "Dr. Nikhil Kulkarni", "Dr. Shruti Bhat", "Dr. Karan Shetty",
      "Dr. Pooja Iyer", "Dr. Sandeep Gowda", "Dr. Ritu Nambiar", "Dr. Manish Patil", "Dr. Neha Gowda",
      "Dr. Vivek Pillai", "Dr. Tanvi Deshpande", "Dr. Anil Krishnan", "Dr. Shreya Nayak", "Dr. Harish Babu",
    ],
  },
  {
    city: "Mumbai",
    stdCode: "22",
    postalCode: "400050",
    roads: ["Linking Road", "S V Road", "Hill Road"],
    localities: ["Bandra", "Andheri", "Bandra"],
    names: [
      "Dr. Advait Kulkarni", "Dr. Neelam Shah", "Dr. Rhea Mehta", "Dr. Omkar Joshi", "Dr. Kavita Naik",
      "Dr. Ishaan Shah", "Dr. Nisha Kamat", "Dr. Rohan Bendre", "Dr. Aarti Deshmukh", "Dr. Mihir Parekh",
      "Dr. Simran Gill", "Dr. Varun Purohit", "Dr. Leena Fernandes", "Dr. Akash Jadhav", "Dr. Mitali Sane",
    ],
  },
  {
    city: "Delhi",
    stdCode: "11",
    postalCode: "110017",
    roads: ["Press Enclave Road", "Aurobindo Marg", "Ring Road"],
    localities: ["Saket", "Hauz Khas", "Dwarka"],
    names: [
      "Dr. Ishita Sethi", "Dr. Arnav Chawla", "Dr. Richa Bansal", "Dr. Dev Khanna", "Dr. Naina Bedi",
      "Dr. Mohit Arora", "Dr. Simran Kohli", "Dr. Kunal Sood", "Dr. Parul Mehra", "Dr. Yash Tandon",
      "Dr. Aditi Dutta", "Dr. Manav Oberoi", "Dr. Swati Ghosh", "Dr. Pranav Gulati", "Dr. Ritu Anand",
    ],
  },
  {
    city: "Hyderabad",
    stdCode: "40",
    postalCode: "500082",
    roads: ["Raj Bhavan Road", "Old Mumbai Highway", "Road No. 2"],
    localities: ["Somajiguda", "Gachibowli", "Banjara Hills"],
    names: [
      "Dr. Harini Reddy", "Dr. Arvind Varma", "Dr. Sravya Kiran", "Dr. Karthik Goud", "Dr. Anusha Naidu",
      "Dr. Vivek Chary", "Dr. Madhavi Rao", "Dr. Rohit Raju", "Dr. Tejaswi Nair", "Dr. Praveen Kumar",
      "Dr. Swetha Babu", "Dr. Nitin Reddy", "Dr. Bhavana Murthy", "Dr. Sumanth Rao", "Dr. Keerthi Shah",
    ],
  },
  {
    city: "Chennai",
    stdCode: "44",
    postalCode: "600006",
    roads: ["Greams Road", "Anna Salai", "T Nagar Main Road"],
    localities: ["Greams Road", "T Nagar", "Adyar"],
    names: [
      "Dr. Aravind Subramanian", "Dr. Meena Balaji", "Dr. Kavin Raj", "Dr. Janani Iyer", "Dr. Bala Murugan",
      "Dr. Nithya Ramesh", "Dr. Sriram Venkatesh", "Dr. Kavitha Anand", "Dr. Hari Prasad", "Dr. Revathi Kumar",
      "Dr. Prakash Natarajan", "Dr. Deepa Srinivasan", "Dr. Ashwin Narayanan", "Dr. Malini Krishnan", "Dr. Gokul Mohan",
    ],
  },
];

const FEES: Record<string, number> = {
  "General Physician": 700,
  Cardiologist: 1200,
  Endocrinologist: 1100,
  "Orthopaedic Surgeon": 1000,
  Dermatologist: 900,
  Pulmonologist: 1100,
  Paediatrician: 850,
  Neurologist: 1400,
  Gynaecologist: 1000,
  Diabetologist: 850,
  "ENT Specialist": 800,
  Psychiatrist: 1000,
  Gastroenterologist: 1100,
};

function requiredDoctorCount(city: string, specialty: string) {
  if (specialty === "General Physician") return 2;
  if (specialty === "Cardiologist" && ["Bengaluru", "Mumbai", "Delhi"].includes(city)) return 2;
  return 1;
}

function makeCoverageDoctor(
  cityIndex: number,
  specialtyIndex: number,
  occurrence: number,
): (typeof doctors)[number] {
  const cityProfile = CITY_PROFILES[cityIndex];
  const specialty = COVERAGE_SPECIALTIES[specialtyIndex];
  const nameIndex = occurrence === 0 ? specialtyIndex : specialty === "General Physician" ? 13 : 14;
  const name = cityProfile.names[nameIndex];
  const locality = cityProfile.localities[(specialtyIndex + occurrence) % cityProfile.localities.length];
  const nameSlug = name.replace(/^Dr\.\s*/i, "").toLowerCase().replace(/[^a-z]+/g, ".");

  return {
    name,
    specialty,
    hospital: `MediAssist Demo ${locality} Medical Centre`,
    city: cityProfile.city,
    locality,
    address: `Sample address, ${locality}, ${cityProfile.city}`,
    phone: "00000 00000",
    email: `demo.${nameSlug}.${cityProfile.city.toLowerCase()}.${specialtyIndex}@mediassist.example`,
    fee: FEES[specialty],
    videoAvailable: true,
    experienceYrs: 6 + ((cityIndex * 5 + specialtyIndex * 2 + occurrence) % 20),
  };
}

function doctorIdentity(name: string, city: string, specialty: string, hospital: string) {
  return `${name.replace(/^Demo\s+/i, "")}|${city}|${specialty}|${hospital}`;
}

async function insertDoctorWithSlots(tx: Prisma.TransactionClient, doctor: (typeof doctors)[number]) {
  const created = await tx.doctor.create({ data: doctor });
  const slots = [];
  for (const day of DAYS) {
    for (const time of CLINIC_TIMES) {
      slots.push({ doctorId: created.id, day, time, type: "IN_CLINIC" });
    }
    if (doctor.videoAvailable) {
      for (const time of VIDEO_TIMES) {
        slots.push({ doctorId: created.id, day, time, type: "VIDEO" });
      }
    }
  }
  await tx.slot.createMany({ data: slots });
}

export async function ensureDoctorsSeeded(prisma: PrismaClient) {
  return prisma.$transaction(async (tx) => {
    const [existingDoctors, groupedCounts] = await Promise.all([
      tx.doctor.findMany({ select: { name: true, city: true, specialty: true, hospital: true } }),
      tx.doctor.groupBy({ by: ["city", "specialty"], _count: { _all: true } }),
    ]);
    const doctorIdentities = new Set(
      existingDoctors.map((doctor) => doctorIdentity(doctor.name, doctor.city, doctor.specialty, doctor.hospital)),
    );
    const counts = new Map(
      groupedCounts.map(({ city, specialty, _count }) => [`${city}|${specialty}`, _count._all]),
    );
    let added = 0;

    for (const doctor of doctors) {
      const identity = doctorIdentity(doctor.name, doctor.city, doctor.specialty, doctor.hospital);
      if (doctorIdentities.has(identity)) continue;
      await insertDoctorWithSlots(tx, doctor);
      doctorIdentities.add(identity);
      const key = `${doctor.city}|${doctor.specialty}`;
      counts.set(key, (counts.get(key) || 0) + 1);
      added += 1;
    }

    for (let cityIndex = 0; cityIndex < CITY_PROFILES.length; cityIndex += 1) {
      const city = CITY_PROFILES[cityIndex].city;
      for (let specialtyIndex = 0; specialtyIndex < COVERAGE_SPECIALTIES.length; specialtyIndex += 1) {
        const specialty = COVERAGE_SPECIALTIES[specialtyIndex];
        const key = `${city}|${specialty}`;
        const currentCount = counts.get(key) || 0;
        const targetCount = requiredDoctorCount(city, specialty);
        for (let occurrence = currentCount; occurrence < targetCount; occurrence += 1) {
          await insertDoctorWithSlots(tx, makeCoverageDoctor(cityIndex, specialtyIndex, occurrence));
          counts.set(key, occurrence + 1);
          added += 1;
        }
      }
    }

    const demoNames = await tx.doctor.findMany({
      where: {
        name: { startsWith: "Demo " },
        hospital: { startsWith: "MediAssist Demo" },
      },
      select: { id: true, name: true },
    });
    for (const doctor of demoNames) {
      await tx.doctor.update({
        where: { id: doctor.id },
        data: { name: doctor.name.replace(/^Demo\s+/i, "") },
      });
    }

    const demoDoctorEmail = process.env.DEMO_DOCTOR_EMAIL?.trim().toLowerCase();
    if (demoDoctorEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(demoDoctorEmail)) {
        throw new Error("DEMO_DOCTOR_EMAIL must be a valid email address.");
      }
      await tx.doctor.updateMany({
        where: {
          hospital: { startsWith: "MediAssist Demo" },
          email: { not: demoDoctorEmail },
        },
        data: { email: demoDoctorEmail },
      });
    }

    await tx.doctor.updateMany({
      where: { videoAvailable: false },
      data: { videoAvailable: true },
    });
    const seededDoctors = await tx.doctor.findMany({ select: { id: true } });
    const existingVideoSlots = await tx.slot.findMany({
      where: {
        doctorId: { in: seededDoctors.map(({ id }) => id) },
        day: ONE_TIME_VIDEO_DAY,
        time: { in: ONE_TIME_VIDEO_TIMES },
        type: "VIDEO",
      },
      select: { doctorId: true, time: true },
    });
    const existingVideoSlotKeys = new Set(
      existingVideoSlots.map(({ doctorId, time }) => `${doctorId}|${time}`),
    );
    const oneTimeVideoSlots = seededDoctors.flatMap(({ id }) =>
      ONE_TIME_VIDEO_TIMES
        .filter((time) => !existingVideoSlotKeys.has(`${id}|${time}`))
        .map((time) => ({
          doctorId: id,
          day: ONE_TIME_VIDEO_DAY,
          time,
          type: "VIDEO",
        })),
    );
    if (oneTimeVideoSlots.length > 0) {
      await tx.slot.createMany({ data: oneTimeVideoSlots });
    }

    return added;
  }, {
    maxWait: 10_000,
    timeout: 120_000,
  });
}
