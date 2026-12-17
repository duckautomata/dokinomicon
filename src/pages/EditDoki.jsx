import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import Undo from "@mui/icons-material/Undo";
import ConfirmSubmitModal from "../components/ConfirmSubmitModal";
import DokiFields from "../components/DokiFields";
import ImageRow from "../components/ImageRow";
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
import notFoundImage from "../assets/404.png";

/**
 * @typedef {import("../store/types").DokiData} DokiData
 */

const tagsToText = (tags) => (Array.isArray(tags) ? tags.join(", ") : "");

const parseTags = (text) =>
    text
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

const sameTags = (a, b) => {
    if (a.length !== b.length) return false;
    return a.every((tag, i) => tag === b[i]);
};

// Field names as they read in the one-line summary sent with an edit.
const FIELD_LABELS = {
    name: "name",
    artists: "artists",
    description: "description",
    debut_date: "debut date",
    debut_stream: "debut stream",
    group: "group",
    tags: "tags",
};

/**
 * @param {Object} props
 * @param {DokiData[]} props.data
 */
export default function EditDoki({ data }) {
    const { doki_id } = useParams();
    const doki = useMemo(() => data.find((d) => d.doki_id === doki_id), [data, doki_id]);

    const [cfg, setCfg] = useState(null);
    const [cfgError, setCfgError] = useState(null);

    const [mode, setMode] = useState("edit");

    const [name, setName] = useState("");
    const [artists, setArtists] = useState("");
    const [description, setDescription] = useState("");
    const [debutDate, setDebutDate] = useState("");
    const [debutStream, setDebutStream] = useState("");
    const [group, setGroup] = useState("");
    const [tagsText, setTagsText] = useState("");
    const [notes, setNotes] = useState("");
    const [reason, setReason] = useState("");

    // Newly uploaded images default to an empty type (so it's obvious the user
    // never specified one) and empty source; both are edited per-row in the
    // list below the dropzone.
    const [pickedQueue, setPickedQueue] = useState([]); // [{ file, image_type, source }]
    const [localPreviewUrl, setLocalPreviewUrl] = useState(null);
    const [uploadedImages, setUploadedImages] = useState([]);

    // Per-existing-image local edits, keyed by image_id. Tracks the user's
    // proposed type/source for each image plus a "deleted" flag the user
    // toggles when they want to suggest removing the image.
    const [existingImageState, setExistingImageState] = useState({});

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
        if (doki?.group) set.add(doki.group);
        return Array.from(set).sort();
    }, [data, doki]);

    // Flatten the doki's existing images across all type buckets into a single
    // ordered list. We keep the original type-grouping order (Headshot,
    // Reference, Screenshot, Asset, Other) so the rows render predictably.
    const allExistingImages = useMemo(() => {
        if (!doki) return [];
        return [
            ...(doki.images?.Headshot ?? []),
            ...(doki.images?.Reference ?? []),
            ...(doki.images?.Screenshot ?? []),
            ...(doki.images?.Asset ?? []),
            ...(doki.images?.Other ?? []),
        ];
    }, [doki]);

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

    useEffect(() => {
        if (!doki) return;
        setName(doki.name ?? "");
        setArtists(doki.artists ?? "");
        setDescription(doki.description ?? "");
        setDebutDate(doki.debut_date ?? "");
        setDebutStream(doki.debut_stream ?? "");
        setGroup(doki.group ?? "");
        setTagsText(tagsToText(doki.tags));
        // Seed the per-image edit state with each existing image's current
        // values; the user mutates these via the rows in Current Images.
        const initial = {};
        for (const img of allExistingImages) {
            initial[img.image_id] = {
                image_type: img.image_type ?? "",
                source: img.source ?? "",
                deleted: false,
            };
        }
        setExistingImageState(initial);
    }, [doki, allExistingImages]);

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

    const editChanges = useMemo(() => {
        if (!doki) return {};
        const changes = {};
        if (name.trim() !== (doki.name ?? "")) changes.name = name.trim();
        if (artists.trim() !== (doki.artists ?? "")) changes.artists = artists.trim();
        if (description.trim() !== (doki.description ?? "")) changes.description = description.trim();
        if (debutDate.trim() !== (doki.debut_date ?? "")) changes.debut_date = debutDate.trim();
        if (debutStream.trim() !== (doki.debut_stream ?? "")) changes.debut_stream = debutStream.trim();
        if (group.trim() !== (doki.group ?? "")) changes.group = group.trim();
        const newTags = parseTags(tagsText);
        if (!sameTags(newTags, doki.tags ?? [])) changes.tags = newTags;
        return changes;
    }, [name, artists, description, debutDate, debutStream, group, tagsText, doki]);

    // Diff existingImageState against the original doki images; returns the
    // edited rows (only those whose type or source actually changed) and the
    // ids of rows the user marked for deletion.
    const existingImageChanges = useMemo(() => {
        const edits = [];
        const deletes = [];
        for (const img of allExistingImages) {
            const state = existingImageState[img.image_id];
            if (!state) continue;
            if (state.deleted) {
                deletes.push(img.image_id);
                continue;
            }
            const origType = img.image_type ?? "";
            const origSource = img.source ?? "";
            if (state.image_type !== origType || state.source !== origSource) {
                edits.push({
                    image_id: img.image_id,
                    image_type: state.image_type,
                    source: state.source,
                });
            }
        }
        return { edits, deletes };
    }, [allExistingImages, existingImageState]);

    if (!doki) {
        return (
            <Page
                back={{ to: "/", label: "Back to Gallery" }}
                image={notFoundImage}
                title={`${site.noun} not found`}
                description={
                    <>
                        No {site.noun.toLowerCase()} was found with id <code>{doki_id}</code>.
                    </>
                }
            />
        );
    }

    const back = { to: `/view/${doki.doki_id}`, label: `Back to ${site.noun}` };
    const editHasFieldChanges = Object.keys(editChanges).length > 0;
    const editHasNewImages = uploadedImages.length > 0;
    const editHasExistingImageChanges =
        existingImageChanges.edits.length > 0 || existingImageChanges.deletes.length > 0;
    const canSubmitEdit =
        (editHasFieldChanges || editHasNewImages || editHasExistingImageChanges) &&
        turnstileToken !== null &&
        !busy &&
        name.trim().length > 0;
    const canSubmitDelete = reason.trim().length > 0 && turnstileToken !== null && !busy;

    const isDirty =
        !success &&
        (mode === "edit"
            ? editHasFieldChanges ||
              editHasNewImages ||
              editHasExistingImageChanges ||
              pickedQueue.length > 0 ||
              notes.trim().length > 0
            : reason.trim().length > 0);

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

    const handleExistingChange = (imageId, patch) => {
        setExistingImageState((prev) => ({ ...prev, [imageId]: { ...prev[imageId], ...patch } }));
    };

    const handleToggleExistingDelete = (imageId) => {
        if (busy) return;
        setExistingImageState((prev) => ({
            ...prev,
            [imageId]: { ...prev[imageId], deleted: !prev[imageId]?.deleted },
        }));
    };

    const handleResetEdits = () => {
        if (busy || !doki) return;
        setName(doki.name ?? "");
        setArtists(doki.artists ?? "");
        setDescription(doki.description ?? "");
        setDebutDate(doki.debut_date ?? "");
        setDebutStream(doki.debut_stream ?? "");
        setGroup(doki.group ?? "");
        setTagsText(tagsToText(doki.tags));
        setNotes("");
        setUploadedImages([]);
        setPickedQueue([]);
        const initial = {};
        for (const img of allExistingImages) {
            initial[img.image_id] = {
                image_type: img.image_type ?? "",
                source: img.source ?? "",
                deleted: false,
            };
        }
        setExistingImageState(initial);
        setError(null);
    };

    // Validate the active mode and open the confirmation modal; nothing is
    // sent until the user confirms.
    const handleSubmit = (e) => {
        e.preventDefault();
        if (mode === "edit" ? !canSubmitEdit : !canSubmitDelete) return;
        setError(null);
        setConfirmOpen(true);
    };

    const performSubmit = async () => {
        setConfirmOpen(false);
        setError(null);

        if (mode === "edit") {
            if (!canSubmitEdit) return; // re-check; state may have changed
            setBusy("submitting");
            try {
                const payload = {
                    target_id: doki.doki_id,
                    changes: editChanges,
                    notes: notes.trim(),
                };
                if (uploadedImages.length > 0) {
                    payload.new_images = uploadedImages.map((img) => ({
                        image_id: img.id,
                        image_type: img.image_type,
                        source: img.source,
                        file_name: img.file_name,
                    }));
                }
                if (existingImageChanges.edits.length > 0) {
                    payload.edited_images = existingImageChanges.edits;
                }
                if (existingImageChanges.deletes.length > 0) {
                    payload.deleted_images = existingImageChanges.deletes;
                }
                // Name the original doki (the name itself may be one of the
                // edits) and list what the edit touches.
                const changedFields = Object.keys(editChanges).map((field) => FIELD_LABELS[field] ?? field);
                if (payload.new_images) changedFields.push("new images");
                if (payload.edited_images) changedFields.push("image details");
                if (payload.deleted_images) changedFields.push("image removals");
                const result = await submitSuggestion({
                    token: turnstileToken,
                    kind: "edit",
                    payload,
                    imageIds: uploadedImages.map((img) => img.id),
                    summary: changedFields.length
                        ? `Update the ${changedFields.join(", ")} on '${doki.name}'`
                        : `Edit the ${site.noun.toLowerCase()} '${doki.name}'`,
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
        } else {
            if (!canSubmitDelete) return; // re-check; state may have changed
            setBusy("submitting");
            try {
                const result = await submitSuggestion({
                    token: turnstileToken,
                    kind: "delete",
                    payload: {
                        target_id: doki.doki_id,
                        reason: reason.trim(),
                    },
                    summary: `Remove the ${site.noun.toLowerCase()} '${doki.name}'`,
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
        }
    };

    const handleModeChange = (newMode) => {
        if (busy || success) return;
        setMode(newMode);
        setError(null);
    };

    if (cfgError) {
        return (
            <Page back={back}>
                <Alert severity="error">Failed to load suggestion config: {cfgError}</Alert>
            </Page>
        );
    }

    if (!cfg) return <Loading>Loading suggestion form…</Loading>;

    if (success) return <SuggestionSent id={success.id} back={back} />;

    const currentHeadshot = doki.images?.Headshot?.[0];

    return (
        <Page
            back={back}
            title={`Suggest a Change to ${doki.name}`}
            description="An admin reviews every suggestion before anything changes on the site."
        >
            <UnsavedChangesGuard when={isDirty} />
            <ConfirmSubmitModal
                open={confirmOpen}
                title={mode === "edit" ? "Submit edit?" : "Request deletion?"}
                message={
                    mode === "edit" ? (
                        <>
                            Submit your edit suggestion for <strong>{doki.name}</strong>?
                        </>
                    ) : (
                        <>
                            Request deletion of <strong>{doki.name}</strong>? An admin will review the request before
                            anything is removed.
                        </>
                    )
                }
                confirmLabel={mode === "edit" ? "Submit" : "Request Deletion"}
                danger={mode === "delete"}
                onConfirm={performSubmit}
                onCancel={() => setConfirmOpen(false)}
            />

            <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                value={mode}
                onChange={(_event, next) => next && handleModeChange(next)}
                aria-label="Kind of change"
                sx={{ mb: 3 }}
            >
                <ToggleButton value="edit" sx={{ px: 2 }}>
                    Edit
                </ToggleButton>
                <ToggleButton value="delete" sx={{ px: 2 }}>
                    Delete
                </ToggleButton>
            </ToggleButtonGroup>

            <Stack component="form" spacing={3} onSubmit={handleSubmit}>
                {mode === "edit" ? (
                    <>
                        <DokiFields
                            idPrefix="edit"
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

                        {allExistingImages.length > 0 && (
                            <div>
                                <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 500, mb: 1 }}>
                                    Current Images ({allExistingImages.length})
                                </Typography>
                                <Stack spacing={1.5} divider={<Divider flexItem />}>
                                    {allExistingImages.map((img) => {
                                        const state = existingImageState[img.image_id] ?? {
                                            image_type: img.image_type ?? "",
                                            source: img.source ?? "",
                                            deleted: false,
                                        };
                                        const label = img.image_name || img.image_id;
                                        return (
                                            <ImageRow
                                                key={img.image_id}
                                                id={img.image_id}
                                                name={label}
                                                previewSrc={img.urlThumb || img.urlWebp}
                                                type={state.image_type}
                                                source={state.source}
                                                onChange={(patch) => handleExistingChange(img.image_id, patch)}
                                                disabled={!!busy}
                                                note={state.deleted ? "Will request deletion" : undefined}
                                                action={
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => handleToggleExistingDelete(img.image_id)}
                                                        disabled={!!busy}
                                                        title={state.deleted ? "Undo deletion" : "Mark for deletion"}
                                                        aria-label={
                                                            state.deleted
                                                                ? `Undo deletion of ${label}`
                                                                : `Mark ${label} for deletion`
                                                        }
                                                    >
                                                        {state.deleted ? (
                                                            <Undo fontSize="small" />
                                                        ) : (
                                                            <DeleteOutlined fontSize="small" />
                                                        )}
                                                    </IconButton>
                                                }
                                            />
                                        );
                                    })}
                                </Stack>
                            </div>
                        )}

                        <NewImages
                            title="New Images"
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
                            id="edit-notes"
                            label="Notes for the reviewer"
                            multiline
                            minRows={3}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            inputProps={{ maxLength: 2000 }}
                        />
                    </>
                ) : (
                    <>
                        {currentHeadshot && (
                            <Box
                                component="img"
                                src={currentHeadshot.urlWebp}
                                alt={`Current ${doki.name}`}
                                sx={{ maxWidth: 200, maxHeight: 200, alignSelf: "flex-start", borderRadius: 1 }}
                            />
                        )}
                        <TextInput
                            id="delete-reason"
                            label="Reason"
                            required
                            multiline
                            minRows={3}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder={`e.g. duplicate of another ${site.noun.toLowerCase()}, violates guidelines, …`}
                            inputProps={{ maxLength: 2000 }}
                        />
                    </>
                )}

                {turnstileEnabled && (
                    <TurnstileWidget
                        siteKey={cfg.turnstile_site_key}
                        onToken={setTurnstileToken}
                        resetRef={turnstileResetRef}
                    />
                )}

                {error && <Alert severity="error">{error}</Alert>}

                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5 }}>
                    {mode === "edit" ? (
                        <>
                            <Button
                                type="submit"
                                variant="contained"
                                size="large"
                                loading={busy === "submitting"}
                                loadingPosition="start"
                                disabled={!canSubmitEdit}
                            >
                                {busy === "submitting" ? "Submitting…" : "Submit Edit"}
                            </Button>
                            <Button
                                size="large"
                                color="inherit"
                                onClick={handleResetEdits}
                                disabled={
                                    !!busy ||
                                    (!editHasFieldChanges && !editHasNewImages && !editHasExistingImageChanges)
                                }
                            >
                                Reset Changes
                            </Button>
                        </>
                    ) : (
                        <Button
                            type="submit"
                            variant="contained"
                            color="error"
                            size="large"
                            loading={busy === "submitting"}
                            loadingPosition="start"
                            disabled={!canSubmitDelete}
                        >
                            {busy === "submitting" ? "Submitting…" : "Request Deletion"}
                        </Button>
                    )}
                </Box>
            </Stack>
        </Page>
    );
}
