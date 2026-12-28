/** People are known by their name in the Tricount, unique there. */
export type Name = string;

/** Some people: sorted, without duplicates. */
export type People = Name[];

/** A number for some people: amounts in cents, or numbers of parts. */
export type ByName = Record<Name, number>;

/** The user of this browser, who paid at the shop, and their roommates. */
export interface Group {
  me: Name;
  others: Name[];
}

export const everyoneIn = ({ me, others }: Group): Name[] => [me, ...others];

export const setOf = (names: Iterable<Name>): People => [...new Set(names)].sort();

export const samePeople = (a: People, b: People): boolean =>
  a.length === b.length && a.every((name, i) => name === b[i]);

export const isOnly = (people: People, name: Name): boolean => samePeople(people, [name]);
