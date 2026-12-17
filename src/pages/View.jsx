import { useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import MuiLink from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { styled } from "@mui/material/styles";
import ArrowBack from "@mui/icons-material/ArrowBack";
import EditOutlined from "@mui/icons-material/EditOutlined";
import DetailsTable from "../components/DetailsTable";
import ImageModal from "../components/ImageModal";
import Page from "../components/Page";
import Thumb from "../components/Thumb";
import { thumbButton } from "../theme";
import VideoIndicator from "../components/VideoIndicator";
import { renderTextWithLinks, formatUrlForDisplay, toHref } from "../utils/textUtils";
import { useAppStore } from "../store/store";
import { site } from "../site";
import notFoundImage from "../assets/404.png";

/**
 * @typedef {import("../store/types").DokiData} DokiData
 * @typedef {import("../store/types").ImageData} ImageData
 */

// Sites that host the actual debut stream (or its VOD). A debut_stream pointing
// anywhere else - an x.com post announcing the debut, say - is credited as a
// source instead, since it isn't a stream to watch.
const STREAM_HOSTS = ["youtube.com", "youtu.be", "youtube-nocookie.com", "twitch.tv"];

const ImageButton = styled("button")(thumbButton, { marginBottom: 16, breakInside: "avoid" });

/**
 * Label for the debut_stream link: "Debut Stream" for a stream host,
 * "Source" for anything else (including anything that isn't a parseable URL).
 *
 * @param {string} url
 * @returns {string}
 */
const debutStreamLabel = (url) => {
    try {
        const { hostname } = new URL(toHref(url));
        const isStream = STREAM_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`));
        return isStream ? "Debut Stream" : "Source";
    } catch {
        return "Source";
    }
};

/**
 * @param {Object} props
 * @param {DokiData[]} props.data
 */
export default function View({ data }) {
    const { doki_id } = useParams();
    const doki = data.find((d) => d.doki_id === doki_id);
    const [selectedImageIndex, setSelectedImageIndex] = useState(null);
    const restoreHomeScroll = useAppStore((state) => state.restoreHomeScroll);

    // Compute a flat array of all images in the order they appear on the page
    const viewableImages = useMemo(() => {
        if (!doki) return [];

        const headshots = doki.images?.Headshot || [];
        const references = doki.images?.Reference || [];
        const screenshots = doki.images?.Screenshot || [];
        const assets = doki.images?.Asset || [];
        const others = doki.images?.Other || [];

        const images = [];

        // 1. Hero image (first headshot)
        if (headshots.length > 0) {
            images.push(headshots[0]);
        }

        // 2. Reference images
        images.push(...references);

        // 3. Screenshot images
        images.push(...screenshots);

        // 4. Asset images
        images.push(...assets);

        // 5. Other images
        images.push(...others);

        // 6. Other Headshots
        if (headshots.length > 1) {
            images.push(...headshots.slice(1));
        }

        return images;
    }, [doki]);

    if (!doki)
        return (
            <Page image={notFoundImage} title={`${site.noun} not found`}>
                <Button component={Link} to="/" variant="contained" sx={{ mt: 1 }}>
                    Return Home
                </Button>
            </Page>
        );

    const headshots = doki.images?.Headshot || [];
    const mainImage = headshots.length > 0 ? headshots[0] : null;

    const handleImageClick = (img) => {
        // Find index in the flat array based on URL
        const index = viewableImages.findIndex((vImg) => vImg.urlWebp === img.urlWebp);
        if (index !== -1) {
            setSelectedImageIndex(index);
        }
    };

    /**
     * @param {string} title
     * @param {ImageData[]} imageList
     */
    const renderImageGroup = (title, imageList) => {
        if (!imageList || imageList.length === 0) return null;

        return (
            <Box component="section" key={title} sx={{ mt: 6 }}>
                <Typography variant="h5" component="h2" sx={{ mb: 2 }}>
                    {title}
                </Typography>
                {/* Columns, so images of any shape fit together uncropped. */}
                <Box sx={{ columns: { xs: 2, sm: "220px" }, columnGap: 2 }}>
                    {imageList.map((img, idx) => (
                        <ImageButton key={`${img.image_id}-${idx}`} type="button" onClick={() => handleImageClick(img)}>
                            <Thumb
                                src={img.urlWebp}
                                alt={`${doki.name} ${title} ${idx + 1}`}
                                isVideo={img.image_ext === ".mp4"}
                            />
                        </ImageButton>
                    ))}
                </Box>
            </Box>
        );
    };

    return (
        <Box sx={{ maxWidth: 1080, mx: "auto" }}>
            <Button
                component={Link}
                to="/"
                onClick={restoreHomeScroll}
                size="small"
                startIcon={<ArrowBack />}
                sx={{ mb: 2, ml: -0.5, color: "text.secondary" }}
            >
                Back to Gallery
            </Button>

            <Box
                sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 380px" },
                    columnGap: 7,
                    rowGap: 5,
                    alignItems: "start",
                }}
            >
                <Box sx={{ textAlign: "center" }}>
                    {mainImage && (
                        <Box
                            component="button"
                            type="button"
                            onClick={() => handleImageClick(mainImage)}
                            sx={{
                                position: "relative",
                                display: "block",
                                maxWidth: 512,
                                mx: "auto",
                                mb: 2.5,
                                p: 0,
                                border: 0,
                                background: "none",
                                cursor: "zoom-in",
                                borderRadius: 1,
                                "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
                            }}
                        >
                            <Box
                                component="img"
                                src={mainImage.urlWebp}
                                alt={doki.name}
                                sx={{ display: "block", maxWidth: "100%", maxHeight: 512, borderRadius: 1 }}
                            />
                            {mainImage.image_ext === ".mp4" && <VideoIndicator />}
                        </Box>
                    )}
                    <Typography variant="h3" component="h1" sx={{ overflowWrap: "anywhere" }}>
                        {doki.name}
                    </Typography>
                    {doki.artists && (
                        <Typography sx={{ color: "text.secondary", mt: 0.5 }}>
                            Created by{" "}
                            <Box component="span" sx={{ color: "text.primary", fontWeight: 500 }}>
                                {renderTextWithLinks(doki.artists)}
                            </Box>
                        </Typography>
                    )}
                    {doki.description && (
                        <Box sx={{ maxWidth: 560, mx: "auto", mt: 2 }}>
                            {doki.description.split("\n").map((paragraph, idx) => (
                                <Typography key={idx} sx={{ mb: 1, overflowWrap: "anywhere" }}>
                                    {renderTextWithLinks(paragraph)}
                                </Typography>
                            ))}
                        </Box>
                    )}
                </Box>

                <section aria-labelledby="doki-details">
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                        <Typography id="doki-details" variant="h6" component="h2">
                            Details
                        </Typography>
                        <Button component={Link} to={`/edit/${doki.doki_id}`} size="small" startIcon={<EditOutlined />}>
                            Suggest Edit
                        </Button>
                    </Box>

                    <DetailsTable
                        rows={[
                            ["Debut Date", doki.debut_date],
                            [
                                debutStreamLabel(doki.debut_stream),
                                doki.debut_stream && (
                                    <MuiLink
                                        href={toHref(doki.debut_stream)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        underline="hover"
                                        title={doki.debut_stream}
                                    >
                                        {formatUrlForDisplay(doki.debut_stream)}
                                    </MuiLink>
                                ),
                            ],
                            ["Group", doki.group],
                            [
                                "Tags",
                                doki.tags?.length > 0 && (
                                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                                        {doki.tags.map((tag) => (
                                            <Chip key={tag} label={tag} size="small" />
                                        ))}
                                    </Box>
                                ),
                            ],
                        ]}
                    />
                </section>
            </Box>

            {renderImageGroup("Reference", doki.images?.Reference)}
            {renderImageGroup("Screenshot", doki.images?.Screenshot)}
            {renderImageGroup("Asset", doki.images?.Asset)}
            {renderImageGroup("Other", doki.images?.Other)}
            {renderImageGroup("Other Headshots", doki.images?.Headshot?.slice(1))}

            {selectedImageIndex !== null && (
                <ImageModal
                    images={viewableImages}
                    selectedIndex={selectedImageIndex}
                    onClose={() => setSelectedImageIndex(null)}
                    onNavigate={setSelectedImageIndex}
                />
            )}
        </Box>
    );
}
