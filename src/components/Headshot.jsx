import { Link } from "react-router-dom";
import Typography from "@mui/material/Typography";
import { styled } from "@mui/material/styles";
import Thumb from "./Thumb";
import { thumbCard } from "../theme";

/**
 * @typedef {import("../store/types").DokiData} DokiData
 * @typedef {import("../store/types").ImageData} ImageData
 */

const Card = styled(Link)(thumbCard);

const Details = styled("div")(({ theme }) => ({
    ...theme.typography.body2,
    color: theme.palette.text.secondary,
    overflowWrap: "anywhere",
}));

/**
 * Headshot component for displaying a Doki card.
 *
 * @param {Object} props
 * @param {DokiData} props.doki
 * @param {ImageData} props.headshot
 * @param {string} [props.title] Card heading, when the doki's name is not the right label. Defaults to the name.
 * @param {() => void} [props.onNavigate] Called when the card is clicked, before the route changes.
 */
export default function Headshot({ doki, headshot, title, onNavigate }) {
    const cardTitle = title || doki.name;

    return (
        <Card to={`/view/${doki.doki_id}`} onClick={onNavigate}>
            <Thumb src={headshot?.urlWebp} alt={cardTitle} isVideo={headshot?.image_ext === ".mp4"} square />
            <Typography component="h3" sx={{ mt: 1, fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere" }}>
                {cardTitle}
            </Typography>
            <Details>
                {doki.artists && <div>Artist: {doki.artists}</div>}
                {doki.debut_date && <div>Debut: {doki.debut_date}</div>}
                {doki.group && <div>Group: {doki.group}</div>}
            </Details>
        </Card>
    );
}
