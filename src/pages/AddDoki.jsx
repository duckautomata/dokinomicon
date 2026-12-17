import { useEffect, useMemo, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import ConfirmSubmitModal from "../components/ConfirmSubmitModal";
import DokiFields from "../components/DokiFields";
import NewImages from "../components/NewImages";
import Page, { Loading } from "../components/Page";
import SuggestionSent from "../components/SuggestionSent";
import TextInput from "../components/TextInput";
import TurnstileWidget from "../components/TurnstileWidget";
import UnsavedChangesGuard from "../components/UnsavedChangesGuard";
import { fetchPublicConfig, uploadImage, submitSuggestion, validateImageFile } from "../utils/contentApi";
import { saveSuggestionId } from "../utils/suggestionIds";
import { site } from "../site";
import { LOG_ERROR } from "../utils/debug";

/**
 * @typedef {import("../store/types").DokiData} DokiData
 */

const BACK = { to: "/", label: "Back to Gallery" };

/**
 * @param {Object} props
 * @param {DokiData[]} [props.data]
 */
export default function AddDoki({ data = [] }) {
    const [cfg, setCfg] = useState(null);
    const [cfgError, setCfgError] = useState(null);

    const [name, setName] = useState("");
    const [artists, setArtists] = useState("");
    const [description, setDescription] = useState("");
    const [debutDate, setDebutDate] = useState("");
    const [debutStream, setDebutStream] = useState("");
    const [group, setGroup] = useState("");
    const [tagsText, setTagsText] = useState("");
    const [notes, setNotes] = useState("");

    // Newly uploaded images default to an empty type (so it's obvious the user
    // never specified one) and empty source; both are edited per-row in the
    // list below the dropzone.
    const [pickedQueue, setPickedQueue] = useState([]); // [{ file, image_type, source }]
    const [localPreviewUrl, setLocalPreviewUrl] = useState(null);
    const [uploadedImages, setUploadedImages] = useState([]);

    // `null` = waiting on the widget; `""` = Turnstile disabled by the server
    // (submit-ready immediately); any other string = an actual issued token.
    // The page is submittable whenever this is non-null, so `=== null` is the
    // canonical "still waiting" check.
    const [turnstileToken, setTurnstileToken] = useState(null);
    const turnstileResetRef = useRef(null);
    const isUploadingRef = useRef(false);

    const [busy, setBusy] = useState(null);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);
    const [confirmOpen, setConfirmOpen] = useState(false);

    const groupOptions = useMemo(() => {
        const set = new Set();
        (data ?? []).forEach((d) => {
            if (d.group) set.add(d.group);
        });
        return Array.from(set).sort();
    }, [data]);

    useEffect(() => {
        fetchPublicConfig()
            .then(setCfg)
            .catch((err) => {
                LOG_ERROR("Failed to fetch public config", err);
                setCfgError(err.message);
            });
    }, []);

    // Server-controlled toggle. Default to enabled if the field is missing
    // (older backend that doesn't return it yet) so we never accidentally
    // bypass verification when we shouldn't.
    const turnstileEnabled = cfg?.turnstile_enabled ?? true;

    // When the server says Turnstile is off, the widget never mounts so it
    // never emits onToken(""). Sync the token state here so submit gates open
    // as soon as the page is interactive.
    useEffect(() => {
        if (cfg && !turnstileEnabled) {
            setTurnstileToken("");
        }
    }, [cfg, turnstileEnabled]);

    const headFile = pickedQueue[0]?.file;
    useEffect(() => {
        if (!headFile) {
            setLocalPreviewUrl(null);
            return undefined;
        }
        const url = URL.createObjectURL(headFile);
        setLocalPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [headFile]);

    useEffect(() => {
        if (pickedQueue.length === 0 || turnstileToken === null || busy) return;
        if (isUploadingRef.current) return;
        isUploadingRef.current = true;

        const head = pickedQueue[0];
        const token = turnstileToken;
        setBusy("uploading");
        setError(null);

        (async () => {
            try {
                const result = await uploadImage({ token, file: head.file });
                setUploadedImages((prev) => [
                    ...prev,
                    {
                        ...result,
                        image_type: head.image_type,
                        source: head.source,
                        file_name: head.file.name,
                    },
                ]);
                setPickedQueue((prev) => prev.slice(1));
            } catch (err) {
                LOG_ERROR("Upload failed", err);
                setError(`Upload failed: ${err.message}`);
                setPickedQueue((prev) => prev.slice(1)); // skip the failed one
            } finally {
                isUploadingRef.current = false;
                setBusy(null);
                turnstileResetRef.current?.();
            }
        })();
    }, [pickedQueue, turnstileToken, busy]);

    const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

    const canSubmit = name.trim().length > 0 && turnstileToken !== null && !busy;
    const isDirty =
        !success &&
        (name.trim().length > 0 ||
            artists.trim().length > 0 ||
            description.trim().length > 0 ||
            debutDate.trim().length > 0 ||
            debutStream.trim().length > 0 ||
            group.trim().length > 0 ||
            tagsText.trim().length > 0 ||
            notes.trim().length > 0 ||
            pickedQueue.length > 0 ||
            uploadedImages.length > 0);

    const handleFileSelected = (file) => {
        setError(null);
        setSuccess(null);
        const validationError = validateImageFile(file, cfg);
        if (validationError) {
            setError(validationError);
            return;
        }
        setPickedQueue((prev) => [...prev, { file, image_type: "", source: "" }]);
    };

    const handleClearQueue = () => {
        if (busy) return;
        setPickedQueue([]);
        setError(null);
    };

    const handleRemoveUploaded = (id) => {
        if (busy) return;
        setUploadedImages((prev) => prev.filter((img) => img.id !== id));
    };

    const handleUploadedChange = (id, patch) => {
        setUploadedImages((prev) => prev.map((img) => (img.id === id ? { ...img, ...patch } : img)));
    };

    // Validate and open the confirmation modal; nothing is sent until the
    // user confirms.
    const handleSubmit = (e) => {
        e.preventDefault();
        if (!canSubmit) return;
        setError(null);
        setConfirmOpen(true);
    };

    const performSubmit = async () => {
        setConfirmOpen(false);
        if (!canSubmit) return; // re-check; state may have changed
        setError(null);
        setBusy("submitting");
        try {
            const payload = {
                name: name.trim(),
                artists: artists.trim(),
                description: description.trim(),
                debut_date: debutDate.trim(),
                debut_stream: debutStream.trim(),
                group: group.trim(),
                tags,
                notes: notes.trim(),
                images: uploadedImages.map((img) => ({
                    image_id: img.id,
                    image_type: img.image_type,
                    source: img.source,
                    file_name: img.file_name,
                })),
            };
            const result = await submitSuggestion({
                token: turnstileToken,
                kind: "new",
                payload,
                imageIds: uploadedImages.map((img) => img.id),
                summary: `Add the ${site.noun.toLowerCase()} '${payload.name}'`,
            });
            saveSuggestionId(result.id);
            setSuccess(result);
        } catch (err) {
            LOG_ERROR("Submit failed", err);
            setError(`Submission failed: ${err.message}`);
        } finally {
            setBusy(null);
            turnstileResetRef.current?.();
        }
    };

    if (cfgError) {
        return (
            <Page back={BACK}>
                <Alert severity="error">Failed to load suggestion config: {cfgError}</Alert>
            </Page>
        );
    }

    if (!cfg) return <Loading>Loading suggestion form…</Loading>;

    if (success) return <SuggestionSent id={success.id} back={BACK} />;

    return (
        <Page
            back={BACK}
            title={`Suggest a New ${site.noun}`}
            description="An admin checks it before it's added to the archive."
        >
            <UnsavedChangesGuard when={isDirty} />
            <ConfirmSubmitModal
                open={confirmOpen}
                title="Submit suggestion?"
                message={
                    <>
                        Submit the new {site.noun.toLowerCase()} <strong>{name.trim()}</strong> for review?
                    </>
                }
                confirmLabel="Submit"
                onConfirm={performSubmit}
                onCancel={() => setConfirmOpen(false)}
            />

            <Stack component="form" spacing={3} onSubmit={handleSubmit}>
                <DokiFields
                    idPrefix="add"
                    fields={{
                        name: [name, setName],
                        artists: [artists, setArtists],
                        description: [description, setDescription],
                        debutDate: [debutDate, setDebutDate],
                        debutStream: [debutStream, setDebutStream],
                        group: [group, setGroup],
                        tags: [tagsText, setTagsText],
                    }}
                    groupOptions={groupOptions}
                />

                <NewImages
                    title="Images"
                    cfg={cfg}
                    images={uploadedImages}
                    onChange={handleUploadedChange}
                    onRemove={handleRemoveUploaded}
                    onSelect={handleFileSelected}
                    onClearQueue={handleClearQueue}
                    queueLength={pickedQueue.length}
                    previewSrc={localPreviewUrl}
                    busy={busy}
                    isVerified={turnstileToken !== null}
                />

                <TextInput
                    id="add-notes"
                    label="Notes for the reviewer"
                    multiline
                    minRows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    inputProps={{ maxLength: 2000 }}
                />

                {turnstileEnabled && (
                    <TurnstileWidget
                        siteKey={cfg.turnstile_site_key}
                        onToken={setTurnstileToken}
                        resetRef={turnstileResetRef}
                    />
                )}

                {error && <Alert severity="error">{error}</Alert>}

                <Box>
                    <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        loading={busy === "submitting"}
                        loadingPosition="start"
                        disabled={!canSubmit}
                    >
                        {busy === "submitting" ? "Submitting…" : "Submit Suggestion"}
                    </Button>
                </Box>
            </Stack>
        </Page>
    );
}
