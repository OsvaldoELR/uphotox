import { redirect } from "next/navigation";

/** The section was renamed «Ofertas» (v0.23.0): old links keep working. */
const OldCatalogPage = () => redirect("/ajustes/ofertas");

export default OldCatalogPage;
