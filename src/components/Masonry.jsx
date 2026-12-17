import { Children, useLayoutEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";

const MIN_COLUMN_WIDTH = 220;
const GAP = 16;

/**
 * Lays out a long list of items of different heights in columns, without the holes a grid would leave. Unlike with CSS
 * `columns`, the order runs left to right, and items stay in their column while images load and change height.
 *
 * @param {object} props
 * @param {import("react").ReactNode} props.children - the items, each with a key
 */
export default function Masonry({ children }) {
    const ref = useRef(null);
    const [columnCount, setColumnCount] = useState(2);

    useLayoutEffect(() => {
        const fitColumns = () => {
            const fitting = Math.floor((ref.current.clientWidth + GAP) / (MIN_COLUMN_WIDTH + GAP));
            setColumnCount(Math.max(2, fitting));
        };
        fitColumns();
        window.addEventListener("resize", fitColumns);
        return () => window.removeEventListener("resize", fitColumns);
    }, []);

    const items = Children.toArray(children);

    return (
        <Box ref={ref} sx={{ display: "flex", alignItems: "flex-start", gap: `${GAP}px` }}>
            {Array.from({ length: columnCount }, (_, column) => (
                <Box
                    key={column}
                    sx={{ display: "flex", flexDirection: "column", gap: `${GAP}px`, flex: "1 1 0", minWidth: 0 }}
                >
                    {items.filter((_item, index) => index % columnCount === column)}
                </Box>
            ))}
        </Box>
    );
}
