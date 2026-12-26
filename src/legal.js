import "./style.css";

const link = (scheme, value) => Object.assign(document.createElement("a"), { href: scheme + value, textContent: value });
const br = () => document.createElement("br");

const target = document.querySelector("[data-operator]");
try {
  const response = await fetch(new URL("operator.json", document.baseURI));
  const { name, street, city, phone, email } = await response.json();
  if (!name) throw new Error("not configured");
  target.replaceChildren(name, br(), street, br(), city, br(), br(),
    ...(phone ? ["Telefon: ", link("tel:", phone), br()] : []), "E-Mail: ", link("mailto:", email));
} catch {
  target.textContent = "Die Anschrift konnte nicht geladen werden. Lade die Seite neu.";
}
