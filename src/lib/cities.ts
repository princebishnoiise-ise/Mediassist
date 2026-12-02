export const CITY_LOCALITIES: Record<string, string[]> = {
  Bengaluru: ["Indiranagar", "Koramangala", "Whitefield", "Bannerghatta", "Jayanagar", "HSR Layout"],
  Mumbai: ["Bandra", "Andheri", "Mahim", "Powai", "Colaba", "Dadar"],
  Delhi: ["Saket", "Hauz Khas", "Greater Kailash", "Dwarka", "Rohini", "Connaught Place"],
  Hyderabad: ["Somajiguda", "Gachibowli", "Banjara Hills", "Hitech City", "Jubilee Hills"],
  Chennai: ["Greams Road", "Manapakkam", "T Nagar", "Adyar", "Anna Nagar", "Velachery"],
};

export const CITIES = Object.keys(CITY_LOCALITIES);

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const GENDERS = ["Female", "Male", "Non-binary", "Prefer not to say"];
export const CONDITIONS = [
  "None",
  "Diabetes",
  "Hypertension",
  "Asthma",
  "Heart disease",
  "Thyroid disorder",
  "Arthritis",
  "Anxiety / Depression",
];
