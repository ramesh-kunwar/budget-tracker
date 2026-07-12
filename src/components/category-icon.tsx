"use client";

import { icons, Tag, type LucideProps } from "lucide-react";

function toPascalCase(kebab: string): string {
  return kebab
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

/** Renders a category's stored icon key (kebab-case lucide name). */
export function CategoryIcon({
  icon,
  ...props
}: { icon: string } & LucideProps) {
  const Icon = icons[toPascalCase(icon) as keyof typeof icons] ?? Tag;
  return <Icon {...props} />;
}
