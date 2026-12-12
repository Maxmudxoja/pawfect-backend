// PET bilan bog'liq TypeScript interfacelari.
import { ObjectId } from "mongoose";
import { PetGender, PetSize, PetSpecies, PetStatus } from "../enums/pet_enum";

export interface Vaccination {
  _id?: ObjectId;
  vaccineName: string;
  vaccinatedAt: Date;
  nextDueAt?: Date;
}

export interface Pet {
  _id: ObjectId;
  ownerId: ObjectId;
  petStatus: PetStatus;
  petName: string;
  petSpecies: PetSpecies;
  petBreed?: string;
  petSize: PetSize;
  petGender?: PetGender;
  petNeutered: boolean;
  petBirthDate?: Date;
  petWeightKg?: number;
  petImage?: string;
  petAllergies: string[];
  petVaccinations: Vaccination[];
  petCareNotes: string;
  createdAt: Date;
  updatedAt: Date;
}

// Egasi yangi pet qo'shganda. ownerId body'dan EMAS, req.member._id dan olinadi.
export interface PetInput {
  petName: string;
  petSpecies: PetSpecies;
  petBreed?: string;
  petSize: PetSize;
  petGender?: PetGender;
  petNeutered?: boolean;
  petBirthDate?: Date;
  petWeightKg?: number;
  petImage?: string;
  petAllergies?: string[];
}

// Egasi o'zgartira oladigan maydonlar. petCareNotes bu yerda YO'Q: uni faqat do'kon yozadi.
export interface PetUpdateInput {
  _id: ObjectId;
  petName?: string;
  petBreed?: string;
  petSize?: PetSize;
  petGender?: PetGender | null; // null -> maydon tozalanadi ($unset)
  petNeutered?: boolean;
  petBirthDate?: Date;
  petWeightKg?: number;
  petImage?: string;
  petAllergies?: string[];
}
