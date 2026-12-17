import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import AddDoki from "./AddDoki";
import { fetchPublicConfig, submitSuggestion, uploadImage } from "../utils/contentApi";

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

describe("AddDoki", () => {
    it("renders the form fields once config is loaded", async () => {
        render(
            <MemoryRouter>
                <AddDoki />
            </MemoryRouter>,
        );

        await waitFor(() => expect(screen.getByText(/Suggest a New Doki/i)).toBeInTheDocument());

        expect(screen.getByLabelText(/^Name/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^Artists/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^Description/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^Tags/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^Group$/i)).toBeInTheDocument();
        expect(screen.queryByLabelText(/Parent ID/i)).not.toBeInTheDocument();
        // No pre-upload type radios or source field, those are edited per-row instead.
        expect(screen.queryByRole("radio", { name: /Headshot/i })).not.toBeInTheDocument();
        expect(screen.queryByLabelText(/^Source/i)).not.toBeInTheDocument();
        expect(screen.getByText(/What does each type mean\?/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /Submit Suggestion/i })).toBeDisabled();
    });

    it("sends the uploaded images with the type and source picked on their rows", async () => {
        // jsdom implements neither
        URL.createObjectURL = vi.fn(() => "blob:preview");
        URL.revokeObjectURL = vi.fn();
        // Without Turnstile, files upload right away.
        fetchPublicConfig.mockResolvedValueOnce({
            turnstile_enabled: false,
            max_image_bytes: 26214400,
            supported_formats: ["png"],
        });
        uploadImage
            .mockResolvedValueOnce({ id: "img-1", urls: { preview: "1.webp" } })
            .mockResolvedValueOnce({ id: "img-2", urls: { preview: "2.webp" } });
        submitSuggestion.mockResolvedValueOnce({ id: "sug_new1" });

        const { container } = render(
            <MemoryRouter>
                <AddDoki data={[{ group: "Main" }]} />
            </MemoryRouter>,
        );
        await screen.findByText(/Suggest a New Doki/i);

        fireEvent.change(screen.getByLabelText("Name *"), { target: { value: " New Doki " } });
        fireEvent.change(screen.getByLabelText("Group"), { target: { value: "Main" } });
        fireEvent.change(screen.getByLabelText("Tags"), { target: { value: "cute, , idol" } });
        fireEvent.change(container.querySelector('input[type="file"]'), {
            target: { files: [new File(["1"], "one.png"), new File(["2"], "two.png")] },
        });

        fireEvent.change(await screen.findByLabelText("Type for two.png"), { target: { value: "Screenshot" } });
        fireEvent.change(screen.getByLabelText("Source for two.png"), { target: { value: "@artist" } });
        fireEvent.click(screen.getByRole("button", { name: "Submit Suggestion" }));
        fireEvent.click(screen.getByRole("button", { name: "Submit" }));

        expect(await screen.findByText("sug_new1")).toBeInTheDocument();
        expect(submitSuggestion).toHaveBeenCalledWith(
            expect.objectContaining({
                kind: "new",
                imageIds: ["img-1", "img-2"],
                summary: "Add the doki 'New Doki'",
                payload: expect.objectContaining({
                    name: "New Doki",
                    group: "Main",
                    tags: ["cute", "idol"],
                    images: [
                        { image_id: "img-1", image_type: "", source: "", file_name: "one.png" },
                        { image_id: "img-2", image_type: "Screenshot", source: "@artist", file_name: "two.png" },
                    ],
                }),
            }),
        );
    });
});
