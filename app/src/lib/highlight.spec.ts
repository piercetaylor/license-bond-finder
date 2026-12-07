import { describe, expect, it } from 'vitest';
import { locate } from './highlight';

describe('locate', () => {
	it('finds a quote across line breaks', () => {
		expect(locate('A b\nc d.', 'b c')).toEqual(['A ', 'b\nc', ' d.']);
	});
	it('treats regex characters literally', () => {
		expect(locate('cost $75,000 (net).', '$75,000 (net)')).toEqual(['cost ', '$75,000 (net)', '.']);
	});
	it('returns null when absent', () => {
		expect(locate('abc', 'xyz')).toBeNull();
	});
});
