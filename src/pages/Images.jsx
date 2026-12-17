import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { styled } from "@mui/material/styles";
import ImageModal from "../components/ImageModal";
import Masonry from "../components/Masonry";
import SearchInput from "../components/SearchInput";
import SelectInput from "../components/SelectInput";
import Thumb from "../components/Thumb";
import { thumbCard } from "../theme";
import { useAppStore } from "../store/store";
import { site } from "../site";

/**
 * @typedef {import("../store/types").DokiData} DokiData
 */

// Plain styled elements, since this page can show over 500 of them.
const Card = styled("button")(thumbCard);

const Name = styled("div")({ marginTop: 8, fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere" });

const Details = styled("div")(({ theme }) => ({
    ...theme.typography.body2,
    color: theme.palette.text.secondary,
    overflowWrap: "anywhere",
}));

/**
 * @param {Object} props
 * @param {DokiData[]} props.data
 */
export default function Images({ data }) {
    const searchQuery = useAppStore((state) => state.imageSearchText);
    const setSearchQuery = useAppStore((state) => state.setImageSearchText);
    const filterType = useAppStore((state) => state.imageFilterType);
    const setFilterType = useAppStore((state) => state.setImageFilterType);
    const [selectedImageIndex, setSelectedImageIndex] = useState(null);

    // Flatten all images into a single array
    const allImages = useMemo(() => {
        const imagesList = [];
        data.forEach((doki) => {
            if (doki.images) {
                Object.keys(doki.images).forEach((imageType) => {
                    doki.images[imageType].forEach((img) => {
                        imagesList.push({
                            ...img,
                            doki_id: doki.doki_id,
                            doki_name: doki.name,
                        });
                    });
                });
            }
        });
        return imagesList;
    }, [data]);

    // Get unique image types for the filter dropdown
    const imageTypes = useMemo(() => {
        const types = new Set();
        allImages.forEach((img) => types.add(img.image_type));
        return ["All", ...Array.from(types).sort()];
    }, [allImages]);

    // Filter images based on search query and type
    const filteredImages = useMemo(() => {
        return allImages.filter((img) => {
            const matchesType = filterType === "All" || img.image_type === filterType;

            if (!matchesType) return false;
            if (!searchQuery) return true;

            const query = searchQuery.toLowerCase();
            return (
                img.image_name?.toLowerCase().includes(query) ||
                img.doki_name?.toLowerCase().includes(query) ||
                img.image_type?.toLowerCase().includes(query)
            );
        });
    }, [allImages, filterType, searchQuery]);

    return (
        <>
            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) 180px" },
                    gap: 1.5,
                    mb: 4,
                }}
            >
                <SearchInput
                    placeholder="Search by image, character, or type..."
                    value={searchQuery}
                    onChange={setSearchQuery}
                />
                <SelectInput
                    id="type-filter"
                    label="Type"
                    size="small"
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                >
                    {imageTypes.map((type) => (
                        <option key={type} value={type}>
                            {type}
                        </option>
                    ))}
                </SelectInput>
            </Box>

            <Masonry>
                {filteredImages.map((img, idx) => (
                    <Card
                        key={`${img.doki_id}-${img.image_id}-${idx}`}
                        type="button"
                        onClick={() => setSelectedImageIndex(idx)}
                    >
                        <Thumb
                            src={img.urlWebp}
                            alt={img.image_name || img.doki_name}
                            isVideo={img.image_ext === ".mp4"}
                        />
                        <Name>{img.image_name || "Untitled"}</Name>
                        <Details>
                            <div>{img.doki_name}</div>
                            <div>{img.image_type}</div>
                        </Details>
                    </Card>
                ))}
            </Masonry>

            {filteredImages.length === 0 && (
                <Typography sx={{ py: 6, textAlign: "center", color: "text.secondary" }}>
                    {/* No images at all (e.g. a brand-new site) is not a search that matched nothing. */}
                    {allImages.length === 0
                        ? `${site.title} doesn't have any images yet.`
                        : "No images found matching your search."}
                </Typography>
            )}

            {selectedImageIndex !== null && (
                <ImageModal
                    images={filteredImages}
                    selectedIndex={selectedImageIndex}
                    onClose={() => setSelectedImageIndex(null)}
                    onNavigate={setSelectedImageIndex}
                />
            )}
        </>
    );
}
