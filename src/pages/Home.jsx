import { useMemo } from "react";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Headshot from "../components/Headshot";
import SearchInput from "../components/SearchInput";
import SelectInput from "../components/SelectInput";
import { useAppStore } from "../store/store";
import { site } from "../site";

/**
 * @typedef {import("../store/types").DokiData} DokiData
 */

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** debut_date is "YYYY-MM-DD", which already sorts chronologically as a plain string. */
const compareIso = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Builds a comparator over a text key. Dokis with a missing value always sink to the bottom,
 * in both directions, so "Debut (oldest)" does not open with the undated ones. Equal keys
 * return 0, so the stable sort falls back to the original csv order.
 */
const byText =
    (keyOf, dir, compare = collator.compare) =>
    (a, b) => {
        const ka = keyOf(a);
        const kb = keyOf(b);
        if (!ka && !kb) return 0;
        if (!ka) return 1;
        if (!kb) return -1;
        return dir * compare(ka, kb);
    };

const imageCount = (doki) => Object.values(doki.images || {}).reduce((total, list) => total + (list?.length || 0), 0);

/**
 * Artists are stored as handles ("@_klaeia & @__tofu__"). "@" and "_" sort below "A", which would
 * bunch those handles at the front, so they are dropped from the sort key only - the card still
 * shows the handle as written.
 */
const artistKey = (doki) => (doki.artists || "").replace(/[@_]/g, "").trim();

/**
 * Hashes a doki_id together with the current shuffle seed into a sort key. Keyed off the id rather
 * than calling Math.random() inside the comparator so that sort() never sees an inconsistent
 * comparator, and so the shuffled order holds still while the user searches or changes the group.
 */
const randomKey = (doki, seed) => {
    const input = `${seed}:${doki.doki_id}`;
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
        hash = (Math.imul(hash, 31) + input.charCodeAt(i)) | 0;
    }
    return hash;
};

/**
 * "Default" has no comparator, which keeps the order the csv file was authored in. "Random" builds
 * its comparator from the seed instead of carrying a fixed one.
 */
const SORT_OPTIONS = [
    { value: "default", label: "Default" },
    { value: "name-asc", label: "Name (A-Z)", comparator: byText((doki) => doki.name, 1) },
    { value: "name-desc", label: "Name (Z-A)", comparator: byText((doki) => doki.name, -1) },
    { value: "debut-desc", label: "Debut (newest)", comparator: byText((doki) => doki.debut_date, -1, compareIso) },
    { value: "debut-asc", label: "Debut (oldest)", comparator: byText((doki) => doki.debut_date, 1, compareIso) },
    { value: "artist-asc", label: "Artist (A-Z)", comparator: byText(artistKey, 1) },
    { value: "group-asc", label: "Group (A-Z)", comparator: byText((doki) => doki.group, 1) },
    // Raw subtraction on purpose: 0 images is a real count, not a missing value.
    { value: "images-desc", label: "Most images", comparator: (a, b) => imageCount(b) - imageCount(a) },
    { value: "random", label: "Random", seeded: (seed) => (a, b) => randomKey(a, seed) - randomKey(b, seed) },
];

/**
 * @param {Object} props
 * @param {DokiData[]} props.data
 */
export default function Home({ data }) {
    const searchQuery = useAppStore((state) => state.homeSearchText);
    const setSearchQuery = useAppStore((state) => state.homeSetSearchText);
    const filterGroup = useAppStore((state) => state.homeFilterGroup);
    const setFilterGroup = useAppStore((state) => state.homeSetFilterGroup);
    const sortBy = useAppStore((state) => state.homeSortBy);
    const setSortBy = useAppStore((state) => state.homeSetSortBy);
    const randomSeed = useAppStore((state) => state.homeRandomSeed);
    const setScrollY = useAppStore((state) => state.homeSetScrollY);

    // Remembered for the view page's "Back to Gallery" link, so it lands on the card just opened.
    const rememberScroll = () => setScrollY(window.scrollY);

    const groups = useMemo(() => {
        const uniqueGroups = new Set();
        data.forEach((doki) => {
            if (doki.group) uniqueGroups.add(doki.group);
        });
        return ["All", ...Array.from(uniqueGroups).sort()];
    }, [data]);

    const filteredData = useMemo(() => {
        return data.filter((doki) => {
            const matchesGroup = filterGroup === "All" || doki.group === filterGroup;
            if (!matchesGroup) return false;

            if (!searchQuery) return true;
            const query = searchQuery.toLowerCase();
            return (
                doki.name.toLowerCase().includes(query) ||
                (doki.tags && doki.tags.some((tag) => tag.toLowerCase().includes(query)))
            );
        });
    }, [data, filterGroup, searchQuery]);

    const sortedData = useMemo(() => {
        const option = SORT_OPTIONS.find((opt) => opt.value === sortBy);
        const comparator = option?.seeded ? option.seeded(randomSeed) : option?.comparator;
        if (!comparator) return filteredData;
        // Copy before sorting: `data` is App state shared with every other route, and
        // `filteredData` is memoized, so sorting either in place would corrupt them.
        return [...filteredData].sort(comparator);
    }, [filteredData, sortBy, randomSeed]);

    const isFiltered = filterGroup !== "All" || sortBy !== "default";

    // The csv files loaded but have no rows yet (e.g. a brand-new site). Filters have nothing to work on.
    if (data.length === 0) {
        return (
            <Box sx={{ maxWidth: 520, mx: "auto", mt: 4, textAlign: "center" }}>
                <Typography variant="h4" component="h2" sx={{ mb: 1 }}>
                    No {site.nounPlural} yet
                </Typography>
                <Typography sx={{ color: "text.secondary", mb: 3 }}>
                    {site.title} doesn&apos;t have any {site.nounPlural} yet. Know one of {site.name}&apos;s characters
                    that belongs here?
                </Typography>
                <Button component={Link} to="/add" variant="contained">
                    Suggest the first {site.noun}
                </Button>
            </Box>
        );
    }

    return (
        <>
            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: {
                        xs: "repeat(2, minmax(0, 1fr))",
                        sm: "minmax(0, 1fr) 160px 180px",
                        md: `minmax(0, 1fr) 160px 180px ${isFiltered ? "auto" : ""}`,
                    },
                    gap: 1.5,
                    mb: 4,
                }}
            >
                <SearchInput
                    placeholder="Search by name or tags..."
                    value={searchQuery}
                    onChange={setSearchQuery}
                    sx={{ gridColumn: { xs: "1 / -1", sm: "auto" } }}
                />
                <SelectInput
                    id="group-filter"
                    label="Group"
                    size="small"
                    value={filterGroup}
                    onChange={(e) => setFilterGroup(e.target.value)}
                >
                    {groups.map((group) => (
                        <option key={group} value={group}>
                            {group}
                        </option>
                    ))}
                </SelectInput>
                <SelectInput
                    id="sort-filter"
                    label="Sort"
                    size="small"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                >
                    {SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </SelectInput>
                {isFiltered && (
                    <Button
                        onClick={() => {
                            setFilterGroup("All");
                            setSortBy("default");
                        }}
                        sx={{ gridColumn: { xs: "1 / -1", md: "auto" }, whiteSpace: "nowrap" }}
                    >
                        Reset Filters
                    </Button>
                )}
            </Box>

            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: {
                        xs: "repeat(2, minmax(0, 1fr))",
                        sm: "repeat(auto-fill, minmax(220px, 1fr))",
                    },
                    columnGap: { xs: 2, sm: 3 },
                    rowGap: { xs: 3, sm: 4 },
                }}
            >
                {sortedData.flatMap((doki) => {
                    const headshots = doki.images?.Headshot || [];

                    if (headshots.length === 0) {
                        return [<Headshot key={`${doki.doki_id}-no-img`} doki={doki} onNavigate={rememberScroll} />];
                    }

                    return headshots.map((headshot, idx) => (
                        <Headshot
                            key={`${doki.doki_id}-img-${idx}`}
                            doki={doki}
                            headshot={headshot}
                            // One card per headshot, so a doki with several of them would otherwise
                            // repeat the same name down the grid. Each card is labelled by its own
                            // image instead, which says what that headshot actually is.
                            title={headshots.length > 1 ? headshot.image_name : undefined}
                            onNavigate={rememberScroll}
                        />
                    ));
                })}
            </Box>
        </>
    );
}
