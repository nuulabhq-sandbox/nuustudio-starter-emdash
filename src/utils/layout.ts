/**
 * The entry's NuuStudio layout ("nuu_layout"). EmDash's generated entry types
 * only list the collection's own fields, so the field is read by name.
 */
export function nuuLayoutOf(data: object | null | undefined): unknown {
	return data ? (data as { nuu_layout?: unknown }).nuu_layout : null;
}
