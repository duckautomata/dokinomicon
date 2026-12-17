import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { site } from "../site";
import Page, { ErrorDetail } from "./Page";

/**
 * Shown in place of the whole app when the archive (data.csv / images.csv)
 * can't be fetched or parsed. In dev mode the error message is included to make
 * debugging easier.
 *
 * @param {Object} props
 * @param {unknown} props.error
 * @param {() => void} props.onRetry - loads the data again
 */
export default function DataLoadError({ error, onRetry }) {
    const showDetail = import.meta.env.DEV && error instanceof Error && error.message;

    return (
        <Box component="main" sx={{ px: 2, py: { xs: 4, sm: 8 } }}>
            <div role="alert">
                <Page title={`Couldn't load the ${site.shortTitle}`} description="Check your connection and try again.">
                    {showDetail && <ErrorDetail>{error.message}</ErrorDetail>}
                    <Button variant="contained" onClick={onRetry}>
                        Retry
                    </Button>
                </Page>
            </div>
        </Box>
    );
}
