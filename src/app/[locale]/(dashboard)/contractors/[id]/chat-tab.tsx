import { IconMessageCircle } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui-biib/Card";
import { IconTile, Row, Rows, RowText } from "@/components/ui-biib/Rows";

/** Studiya bilan suhbatlar: har bir loyihaning özi alohida, töliq ekranda oçiladi. */
export function StudioChatTab({ companyId, projects, emptyLabel }: { companyId: string; projects: { id: string; name: string }[]; emptyLabel: string }) {
  return (
    <Card>
      {projects.length === 0 ? (
        <EmptyState icon={IconMessageCircle} title={emptyLabel} />
      ) : (
        <Rows>
          {projects.map((p) => (
            <Row key={p.id} href={`/contractors/${companyId}/chat/${p.id}`}>
              <IconTile icon={IconMessageCircle} />
              <RowText title={p.name} />
            </Row>
          ))}
        </Rows>
      )}
    </Card>
  );
}
