import { Argument, Command, InvalidArgumentError } from 'commander';
import { dlsiteId } from '../services/work.ts';
import { errorMessage } from '../alfred/feedback.ts';

export function registerWork(cli: Command): void {
  const work = cli.command('work')
    .description('Work utilities')
    .action(() => { work.error('Missing subcommand. Use work --help.'); });

  work.addCommand(dlsiteIdCommand());
  cli.addCommand(dlsiteIdCommand(), { isDefault: true });
}

function dlsiteIdCommand(): Command {
  return new Command('dlsite-id')
    .exitOverride()
    .configureOutput({ outputError: () => {} })
    .description('Print the numeric DLsite ID')
    .addArgument(new Argument('<input>', 'Numeric work ID, RJ number or HTTP(S) Kikoeru work URL')
      .argParser((input: string) => {
        try {
          return dlsiteId(input);
        } catch (error) {
          throw new InvalidArgumentError(errorMessage(error));
        }
      }))
    .addHelpText('after', '\nExample: kikoeru work dlsite-id https://example.com/work/1234567')
    .action((id: string) => { console.log(id); });
}
