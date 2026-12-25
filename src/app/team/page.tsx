import type { Metadata } from "next";
import { Team } from "./Team";

export const metadata: Metadata = {
  title: "Field Tracker: команда",
  description: "Кто делает Field Tracker: Амир Сыздыков и Алинур Манасов.",
};

export default function TeamPage() {
  return <Team />;
}
