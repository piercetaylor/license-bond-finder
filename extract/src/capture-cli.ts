import { main } from './capture';

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
