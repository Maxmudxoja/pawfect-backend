// Hayvon turi. Hozircha it va mushuk (Koreyada eng ko'p uchraydigan ikkitasi).
export enum PetSpecies {
  DOG = "DOG",
  CAT = "CAT",
}

// Hayvon o'lchami. Grooming narxi va davomiyligi shunga qarab hisoblanadi.
// SMALL ~7kg gacha, MEDIUM ~7-15kg, LARGE 15kg dan ortiq.
export enum PetSize {
  SMALL = "SMALL",
  MEDIUM = "MEDIUM",
  LARGE = "LARGE",
}

export enum PetGender {
  MALE = "MALE",
  FEMALE = "FEMALE",
}

// ACTIVE = profil faol, DELETE = egasi o'chirgan (bron tarixi saqlanib qolishi uchun bazadan o'chirilmaydi).
export enum PetStatus {
  ACTIVE = "ACTIVE",
  DELETE = "DELETE",
}
