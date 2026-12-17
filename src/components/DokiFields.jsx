import SelectInput from "./SelectInput";
import TextInput from "./TextInput";

/**
 * The fields that describe a doki, shared by the add and edit forms.
 * @param {object} props
 * @param {string} props.idPrefix
 * @param {Record<"name" | "artists" | "description" | "debutDate" | "debutStream" | "group" | "tags", [string, (value: string) => void]>} props.fields
 *   each field's value and setter
 * @param {string[]} props.groupOptions
 */
export default function DokiFields({ idPrefix, fields, groupOptions }) {
    const bind = (key) => {
        const [value, setValue] = fields[key];
        return { value, onChange: (e) => setValue(e.target.value) };
    };

    return (
        <>
            <TextInput
                id={`${idPrefix}-name`}
                label="Name"
                required
                inputProps={{ maxLength: 100 }}
                {...bind("name")}
            />
            <TextInput
                id={`${idPrefix}-artists`}
                label="Artists"
                helperText="Separate artists with commas"
                inputProps={{ maxLength: 500 }}
                {...bind("artists")}
            />
            <TextInput
                id={`${idPrefix}-description`}
                label="Description"
                multiline
                minRows={3}
                inputProps={{ maxLength: 5000 }}
                {...bind("description")}
            />
            <TextInput
                id={`${idPrefix}-debut-date`}
                label="Debut Date"
                helperText="As YYYY-MM-DD, such as 2024-05-01"
                inputProps={{ maxLength: 32 }}
                {...bind("debutDate")}
            />
            <TextInput
                id={`${idPrefix}-debut-stream`}
                label="Debut Stream"
                helperText="A link to the VOD"
                inputProps={{ maxLength: 500 }}
                {...bind("debutStream")}
            />
            <SelectInput id={`${idPrefix}-group`} label="Group" {...bind("group")}>
                <option value="">-None-</option>
                {groupOptions.map((option) => (
                    <option key={option} value={option}>
                        {option}
                    </option>
                ))}
            </SelectInput>
            <TextInput
                id={`${idPrefix}-tags`}
                label="Tags"
                helperText="Separate tags with commas"
                placeholder="cute, dance, idol"
                {...bind("tags")}
            />
        </>
    );
}
