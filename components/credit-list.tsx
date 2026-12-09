import type { SampleCredit } from "@/lib/projects";

export function CreditList({ credits }: { credits: SampleCredit[] }) {
  return (
    <ul className="space-y-3 text-sm">
      {credits.map((credit) => (
        <li key={credit.name}>
          <p className="font-medium">{credit.name}</p>
          <ul className="text-muted-foreground">
            {credit.roles.map((role) => (
              <li key={role}>{role}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
