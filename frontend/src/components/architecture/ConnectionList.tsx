/**
 * The diagram's text alternative (Requirements 5.3, 5.8): `diagram.text` as a
 * numbered list, inside a disclosure that is open by default. The list's id
 * is the diagram's aria-describedby target, for both renderers.
 */
import { Disclosure } from "../ui/Disclosure";

export const CONNECTIONS_TITLE = "Connections";
export const NO_CONNECTIONS = "No connections were sent with this result.";

export interface ConnectionListProps {
  /** `diagram.text` from the API, one line per edge. */
  text: readonly string[];
  /** Id for the list, referenced by the diagram's aria-describedby. */
  id: string;
}

export function ConnectionList({ text, id }: ConnectionListProps) {
  return (
    <Disclosure title={CONNECTIONS_TITLE} count={text.length} defaultOpen>
      {text.length > 0 ? (
        <ol id={id} className="list-decimal space-y-1 pl-6 font-mono text-sm" data-connection-list="">
          {text.map((line, index) => (
            <li key={`${line}-${index}`}>{line}</li>
          ))}
        </ol>
      ) : (
        <p id={id} className="text-sm text-text-2">
          {NO_CONNECTIONS}
        </p>
      )}
    </Disclosure>
  );
}
