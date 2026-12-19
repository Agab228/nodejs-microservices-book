import { ReliableBalances1800000000000 } from './1800000000000-ReliableBalances';
import { AddUserEntity1690054532215 } from './1690054532215-AddUserEntity';
import { AddIndexForFieldLogin1691005113501 } from './1691005113501-AddIndexForFieldLogin';
import { AddIndexForLoginAndPhone1691008721966 } from './1691008721966-AddIndexForLoginAndPhone';
import { AddBalanaceAndIsDeleted1692024674682 } from './1692024674682-addBalanaceAndIsDeleted';

export default [
  // Original migrations run before the reliability additions.
  AddUserEntity1690054532215,
  AddIndexForFieldLogin1691005113501,
  AddIndexForLoginAndPhone1691008721966,
  AddBalanaceAndIsDeleted1692024674682,
  ReliableBalances1800000000000,
];
