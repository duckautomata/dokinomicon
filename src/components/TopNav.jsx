import { Suspense, lazy } from "react";
import { NavLink } from "react-router-dom";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Toolbar from "@mui/material/Toolbar";
import { sites } from "../../sites.config.js";
import { hubUrl } from "../config";
import { site } from "../site";
import ScrollToTop from "./ScrollToTop";
import SiteMenu from "./SiteMenu";
import SuggestionsDropdown from "./SuggestionsDropdown";

// The production build knows this is null, and leaves the badges out of the bundle altogether.
const EnvironmentBadges =
    import.meta.env.VITE_ENVIRONMENT === "prod" ? null : lazy(() => import("./EnvironmentBadges"));

// Every site in config order, so the rows stay put when switching sites. Paths are
// built at runtime: a literal "/<slug>/" would fail the build's check for another site's base.
const menuSites = Object.values(sites).map((s) => ({
    id: s.id,
    title: s.shortTitle,
    subtitle: s.name,
    href: `/${s.slug}/`,
    iconSrc: `/${s.slug}/favicon-32x32.png`,
    iconSrcSet: `/${s.slug}/favicon-32x32.png 1x, /${s.slug}/android-chrome-192x192.png 2x`,
    current: s.id === site.id,
}));

const navLinkSx = { "&.active": { color: "primary.main", bgcolor: "primary.soft" } };

/** The sticky top header. */
export default function TopNav() {
    return (
        <AppBar
            position="sticky"
            elevation={0}
            sx={{
                bgcolor: "background.default",
                color: "text.primary",
                borderBottom: 1,
                borderColor: "divider",
            }}
        >
            <Toolbar
                disableGutters
                sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: { xs: 1, sm: 2 },
                    px: { xs: 2, sm: 4 },
                    py: { xs: 1.5, sm: 2 },
                    minHeight: 0,
                }}
            >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
                    <SiteMenu title={site.shortTitle} sites={menuSites} hubUrl={hubUrl} />
                    {EnvironmentBadges && (
                        <Suspense fallback={null}>
                            <EnvironmentBadges />
                        </Suspense>
                    )}
                </Box>
                <Box component="nav" sx={{ display: "flex", alignItems: "center", gap: { xs: 0.5, sm: 1 } }}>
                    <Button component={NavLink} to="/" end color="inherit" sx={navLinkSx}>
                        Home
                    </Button>
                    <Button component={NavLink} to="/image" color="inherit" sx={navLinkSx}>
                        Images
                    </Button>
                    <SuggestionsDropdown />
                    <ScrollToTop />
                </Box>
            </Toolbar>
        </AppBar>
    );
}
