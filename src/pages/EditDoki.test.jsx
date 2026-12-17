import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import EditDoki from "./EditDoki";
import { fetchPublicConfig, submitSuggestion } from "../utils/contentApi";

vi.mock("../utils/contentApi", () => ({
    fetchPublicConfig: vi.fn(() =>
        Promise.resolve({
            turnstile_site_key: "test-key",
            allowed_sites: ["dokinomicon"],
            max_image_bytes: 26214400,
            max_video_bytes: 104857600,
            supported_formats: ["png", "jpg", "webp"],
            public_url_prefix: "https://cdn.test",
            pending_prefix: "_pending/",
        }),
    ),
    uploadImage: vi.fn(),
    submitSuggestion: vi.fn(),
    validateImageFile: vi.fn(() => null),
}));

vi.mock("../components/TurnstileWidget", () => ({
    default: () => <div data-testid="turnstile" />,
}));

vi.mock("../components/UnsavedChangesGuard", () => ({
    default: () => null,
}));

const mockData = [
    {
        doki_id: "doki-1",
        name: "Test Doki",
        artists: "Test Artist",
        description: "A cool test doki.",
        debut_date: "2024-01-01",
        debut_stream: "https://example.com/vod",
        group: "Test Group",
        parent_id: "",
        tags: ["cute", "test"],
        images: {
            Headshot: [
                {
                    image_id: "img-headshot",
                    image_name: "Main Headshot",
                    image_ext: ".webp",
                    image_type: "Headshot",
                    source: "https://twitter.com/example",
                    urlWebp: "headshot.webp",
                    urlThumb: "headshot-thumb.webp",
                },
            ],
            Reference: [
                {
                    image_id: "img-ref",
                    image_name: "Ref 1",
                    image_ext: ".webp",
                    image_type: "Reference",
                    source: "",
                    urlWebp: "ref.webp",
                    urlThumb: "ref-thumb.webp",
                },
            ],
        },
    },
];

const renderAt = (path) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/edit/:doki_id" element={<EditDoki data={mockData} />} />
            </Routes>
        </MemoryRouter>,
    );

describe("EditDoki", () => {
    it("renders edit form prefilled when doki exists", async () => {
        renderAt("/edit/doki-1");

        await waitFor(() => expect(screen.getByText(/Suggest a Change/i)).toBeInTheDocument());

        const nameInput = screen.getByLabelText(/^Name/i);
        expect(nameInput).toHaveValue("Test Doki");

        const groupSelect = screen.getByLabelText(/^Group$/i);
        expect(groupSelect.tagName).toBe("SELECT");
        expect(groupSelect).toHaveValue("Test Group");

        expect(screen.queryByLabelText(/Parent ID/i)).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Submit Edit/i })).toBeDisabled();
    });

    it("shows not-found state when doki id is unknown", () => {
        renderAt("/edit/missing");
        expect(screen.getByText(/Doki not found/i)).toBeInTheDocument();
    });

    it("switches to delete mode and shows reason field", async () => {
        renderAt("/edit/doki-1");
        await waitFor(() => expect(screen.getByText(/Suggest a Change/i)).toBeInTheDocument());

        fireEvent.click(screen.getByRole("button", { name: "Delete" }));

        expect(screen.getByLabelText(/Reason/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Request Deletion/i })).toBeDisabled();
    });

    it("shows existing images with editable type/source and a delete toggle", async () => {
        renderAt("/edit/doki-1");
        await waitFor(() => expect(screen.getByText(/Suggest a Change/i)).toBeInTheDocument());

        // Heading for the section
        expect(screen.getByText(/Current Images/i)).toBeInTheDocument();

        // Per-row controls for the seeded images
        const headshotType = screen.getByLabelText(/Type for Main Headshot/i);
        expect(headshotType).toHaveValue("Headshot");
        const headshotSource = screen.getByLabelText(/Source for Main Headshot/i);
        expect(headshotSource).toHaveValue("https://twitter.com/example");

        const refType = screen.getByLabelText(/Type for Ref 1/i);
        expect(refType).toHaveValue("Reference");

        // Submit is disabled until the user actually changes something
        expect(screen.getByRole("button", { name: /Submit Edit/i })).toBeDisabled();
    });

    it("counts marking an existing image for deletion as a change, and can undo it", async () => {
        renderAt("/edit/doki-1");
        await waitFor(() => expect(screen.getByText(/Suggest a Change/i)).toBeInTheDocument());

        const reset = screen.getByRole("button", { name: "Reset Changes" });
        expect(reset).toBeDisabled();

        fireEvent.click(screen.getByRole("button", { name: /Mark Main Headshot for deletion/i }));
        expect(screen.getByText(/Will request deletion/i)).toBeInTheDocument();
        expect(screen.queryByLabelText(/Type for Main Headshot/i)).not.toBeInTheDocument();
        expect(reset).toBeEnabled();

        fireEvent.click(screen.getByRole("button", { name: /Undo deletion of Main Headshot/i }));
        expect(screen.queryByText(/Will request deletion/i)).not.toBeInTheDocument();
        expect(screen.getByLabelText(/Type for Main Headshot/i)).toHaveValue("Headshot");
        expect(reset).toBeDisabled();
    });

    it("sends only the fields and images that changed", async () => {
        // Without Turnstile the form can be submitted right away.
        fetchPublicConfig.mockResolvedValueOnce({
            turnstile_enabled: false,
            max_image_bytes: 26214400,
            supported_formats: ["png"],
        });
        submitSuggestion.mockResolvedValueOnce({ id: "sug_edit1" });
        renderAt("/edit/doki-1");
        await screen.findByText(/Suggest a Change/i);

        fireEvent.change(screen.getByLabelText("Group"), { target: { value: "" } });
        fireEvent.change(screen.getByLabelText("Type for Ref 1"), { target: { value: "Asset" } });
        fireEvent.change(screen.getByLabelText("Source for Ref 1"), { target: { value: "@artist" } });
        fireEvent.click(screen.getByRole("button", { name: /Mark Main Headshot for deletion/i }));
        fireEvent.click(screen.getByRole("button", { name: "Submit Edit" }));
        fireEvent.click(screen.getByRole("button", { name: "Submit" }));

        expect(await screen.findByText("sug_edit1")).toBeInTheDocument();
        expect(submitSuggestion).toHaveBeenCalledWith(
            expect.objectContaining({
                kind: "edit",
                payload: {
                    target_id: "doki-1",
                    changes: { group: "" },
                    notes: "",
                    edited_images: [{ image_id: "img-ref", image_type: "Asset", source: "@artist" }],
                    deleted_images: ["img-headshot"],
                },
                summary: "Update the group, image details, image removals on 'Test Doki'",
            }),
        );
    });
});
