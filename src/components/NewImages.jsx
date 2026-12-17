import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Close from "@mui/icons-material/Close";
import { IMAGE_TYPES } from "../utils/imageTypes";
import ImageDropZone from "./ImageDropZone";
import ImageRow from "./ImageRow";

/**
 * The images being added in a suggestion form: those uploaded so far, and the dropzone for more.
 * @param {object} props
 * @param {string} props.title
 * @param {object} props.cfg - the public config, for the formats and sizes the server accepts
 * @param {{ id: string, image_type: string, source: string, file_name: string, urls: { preview: string } }[]} props.images
 * @param {(id: string, patch: { image_type?: string, source?: string }) => void} props.onChange
 * @param {(id: string) => void} props.onRemove
 * @param {(file: File) => void} props.onSelect - called once per picked file
 * @param {() => void} props.onClearQueue
 * @param {number} props.queueLength - files picked but not uploaded yet
 * @param {string | null} props.previewSrc - the file being uploaded
 * @param {string | null} props.busy - "uploading" or "submitting" while the form is working
 * @param {boolean} props.isVerified - whether Turnstile has handed out a token
 */
export default function NewImages({
    title,
    cfg,
    images,
    onChange,
    onRemove,
    onSelect,
    onClearQueue,
    queueLength,
    previewSrc,
    busy,
    isVerified,
}) {
    const formats = cfg.supported_formats ?? [];
    const maxMb = (cfg.max_image_bytes / (1024 * 1024)).toFixed(0);
    // An older server reports a single cap; a newer one gives video its own, larger one.
    const maxVideoMb = ((cfg.max_video_bytes ?? cfg.max_image_bytes) / (1024 * 1024)).toFixed(0);
    const sizeHint =
        maxVideoMb === maxMb ? `Up to ${maxMb} MB` : `Images up to ${maxMb} MB, videos up to ${maxVideoMb} MB`;

    let overlay = null;
    if (busy === "uploading") {
        overlay = queueLength > 1 ? `Uploading… (${queueLength} left)` : "Uploading…";
    } else if (queueLength > 0 && !isVerified) {
        overlay = "Waiting for verification…";
    }

    return (
        <div>
            <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 500, mb: 1 }}>
                {title}
            </Typography>

            {images.length > 0 && (
                <Stack spacing={1.5} divider={<Divider flexItem />} sx={{ mb: 2 }}>
                    {images.map((img) => (
                        <ImageRow
                            key={img.id}
                            id={img.id}
                            name={img.file_name}
                            previewSrc={img.urls.preview}
                            type={img.image_type}
                            source={img.source ?? ""}
                            onChange={(patch) => onChange(img.id, patch)}
                            disabled={!!busy}
                            action={
                                <IconButton
                                    size="small"
                                    onClick={() => onRemove(img.id)}
                                    disabled={!!busy}
                                    aria-label={`Remove ${img.file_name}`}
                                >
                                    <Close fontSize="small" />
                                </IconButton>
                            }
                        />
                    ))}
                </Stack>
            )}

            <ImageDropZone
                accept={formats.map((f) => `.${f}`).join(",")}
                multiple
                onSelect={onSelect}
                previewSrc={previewSrc}
                overlay={overlay}
                onClear={onClearQueue}
                clearable={queueLength > 0 && !busy}
                placeholder={images.length > 0 ? "Add more images" : "Drop images here, or click to browse"}
                disabled={busy === "submitting"}
                sx={{ height: images.length > 0 ? 96 : 160 }}
            />
            <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.75 }}>
                {formats.join(", ")}. {sizeHint}.
            </Typography>

            <Box
                component="details"
                sx={{ mt: 1, typography: "body2", "& summary": { cursor: "pointer" }, "& ul": { my: 1, pl: 3 } }}
            >
                <summary>What does each type mean?</summary>
                <ul>
                    {Object.entries(IMAGE_TYPES).map(([type, meaning]) => (
                        <li key={type}>
                            <strong>{type}</strong>: {meaning}
                        </li>
                    ))}
                </ul>
            </Box>
        </div>
    );
}
