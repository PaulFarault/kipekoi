/** The pages of the extension, in a tab: the settings, the products and their groups. */
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { RECEIPTS_TAB } from "../intermarche/addresses.ts";
import { applyLook } from "../ui/apply-look.ts";
import { GroupsPage } from "./groups-page.tsx";
import { PrivacyPage } from "./privacy-page.tsx";
import { ProductsPage } from "./products-page.tsx";
import { SettingsPage } from "./settings-page.tsx";

const MENU = { settings: "Réglages", products: "Articles", groups: "Groupes" };
const PAGES = { ...MENU, privacy: "Confidentialité et mentions" };
type Page = keyof typeof PAGES;

function pageOfAddress(): Page {
  const name = location.hash.slice(1);
  return name in PAGES ? (name as Page) : "settings";
}

function Pages() {
  const [page, setPage] = useState(pageOfAddress);
  const [target, setTarget] = useState<string | null>(null); // the group to open
  const openGroup = (id: string) => {
    setTarget(id);
    location.hash = "groups";
  };
  useEffect(() => {
    addEventListener("hashchange", () => {
      setPage(pageOfAddress());
      scrollTo(0, 0);
    });
  }, []);
  useEffect(() => {
    document.title = `Kipékoi - ${PAGES[page]}`;
  }, [page]);
  return (
    <>
      <nav aria-label="Pages de l'extension">
        {Object.entries(MENU).map(([name, title]) => (
          <a
            key={name}
            id={`${name}-link`}
            href={`#${name}`}
            aria-current={name === page ? "page" : undefined}
          >
            {title}
          </a>
        ))}
        <button type="button" class="main" onClick={() => location.assign(RECEIPTS_TAB)}>
          Voir mes tickets
        </button>
      </nav>
      <main>
        {/* They stay there: what is typed isn't lost. */}
        <div id="settings-page" hidden={page !== "settings"}>
          <SettingsPage />
        </div>
        <div hidden={page !== "products"}>
          <ProductsPage isShown={page === "products"} onOpenGroup={openGroup} />
        </div>
        <div hidden={page !== "groups"}>
          <GroupsPage
            isShown={page === "groups"}
            target={target}
            onTargetShown={() => setTarget(null)}
            onOpenGroup={openGroup}
          />
        </div>
        {page === "privacy" && <PrivacyPage />}
      </main>
      <footer class="soft">
        <p>Extension non officielle : elle peut cesser de fonctionner à tout moment.</p>
        <a href="#privacy" aria-current={page === "privacy" ? "page" : undefined}>
          {PAGES.privacy}
        </a>
      </footer>
    </>
  );
}

await applyLook();
render(<Pages />, document.body);
