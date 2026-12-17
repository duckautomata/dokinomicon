import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { checkerboard } from "../theme";
import { IMAGE_TYPES } from "../utils/imageTypes";
import SelectInput from "./SelectInput";
import TextInput from "./TextInput";

/**
 * An image in a suggestion form, with its type and source.
 * @param {object} props
 * @param {string} props.id - unique on the page
 * @param {string} props.name - what the image is called, for screen readers
 * @param {string} props.previewSrc
 * @param {string} props.type - empty when none has been picked yet
 * @param {string} props.source
 * @param {(patch: { image_type?: string, source?: string }) => void} props.onChange
 * @param {boolean} [props.disabled]
 * @param {string} [props.note] - replaces the fields, e.g. when the image is going to be deleted
 * @param {React.ReactNode} props.action - the button at the end of the row
 */
export default function ImageRow({ id, name, previewSrc, type, source, onChange, disabled, note, action }) {
    return (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
            <Box
                component="img"
                src={previewSrc}
                alt=""
                loading="lazy"
                sx={[
                    checkerboard(14),
                    {
                        width: 64,
                        height: 64,
                        flexShrink: 0,
                        borderRadius: 1,
                        objectFit: "contain",
                        opacity: note ? 0.5 : 1,
                    },
                ]}
            />
            {note ? (
                <Typography variant="body2" sx={{ flex: 1, color: "error.main" }}>
                    {note}
                </Typography>
            ) : (
                // On phones the fields take a row of their own, under the image and the button.
                <Box
                    sx={{
                        display: "flex",
                        gap: 1.5,
                        flex: { xs: "1 0 100%", sm: 1 },
                        order: { xs: 1, sm: 0 },
                        minWidth: 0,
                    }}
                >
                    <SelectInput
                        id={`type-${id}`}
                        label="Type"
                        size="small"
                        value={type}
                        onChange={(e) => onChange({ image_type: e.target.value })}
                        disabled={disabled}
                        inputProps={{ "aria-label": `Type for ${name}` }}
                        sx={{ width: 136, flexShrink: 0 }}
                    >
                        {!type && <option value="">-Pick one-</option>}
                        {Object.keys(IMAGE_TYPES).map((option) => (
                            <option key={option} value={option}>
                                {option}
                            </option>
                        ))}
                    </SelectInput>
                    <TextInput
                        id={`source-${id}`}
                        label="Source"
                        size="small"
                        value={source}
                        onChange={(e) => onChange({ source: e.target.value })}
                        placeholder="Tweet URL or @artist"
                        disabled={disabled}
                        inputProps={{ maxLength: 500, "aria-label": `Source for ${name}` }}
                    />
                </Box>
            )}
            <Box sx={{ ml: "auto" }}>{action}</Box>
        </Box>
    );
}
