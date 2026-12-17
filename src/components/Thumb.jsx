import { useState } from "react";
import { styled } from "@mui/material/styles";
import VideoIndicator from "./VideoIndicator";

const Frame = styled("div")(({ theme }) => ({
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    // Easier to click when the image is a very flat strip.
    minHeight: 48,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: theme.palette.background.inset,
    // Holds a square's worth of space until the image has loaded and its own shape is known.
    "& > img": { width: "100%", height: "auto", aspectRatio: "auto 1" },
}));

const Letter = styled("span")(({ theme }) => ({
    display: "grid",
    placeItems: "center",
    width: "100%",
    aspectRatio: "1",
    color: theme.palette.text.secondary,
    fontSize: "4rem",
    fontWeight: 700,
}));

const SquareFrame = styled(Frame)({
    aspectRatio: "1",
    "& > img": { height: "100%", objectFit: "cover" },
});

/**
 * An image in a gallery. Shows the first letter of its name when there is no image, or it fails to load.
 * @param {object} props
 * @param {string} [props.src]
 * @param {string} props.alt
 * @param {boolean} [props.isVideo] - marks the image as a video's preview
 * @param {boolean} [props.square] - crops the image to a square, instead of showing all of it
 */
export default function Thumb({ src, alt, isVideo, square = false }) {
    const [failed, setFailed] = useState(false);
    const Container = square ? SquareFrame : Frame;

    return (
        <Container>
            {src && !failed ? (
                <>
                    <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />
                    {isVideo && <VideoIndicator />}
                </>
            ) : (
                <Letter aria-hidden>{alt.charAt(0)}</Letter>
            )}
        </Container>
    );
}
