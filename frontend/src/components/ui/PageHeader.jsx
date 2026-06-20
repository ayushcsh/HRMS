import Button from './Button'

function PageHeader({ title, primaryActionLabel, onPrimaryAction, primaryActionClassName = '' }) {
  return (
    <div className="page-header">
      <h1>{title}</h1>
      {primaryActionLabel ? <Button className={primaryActionClassName} onClick={onPrimaryAction}>{primaryActionLabel}</Button> : null}
    </div>
  )
}

export default PageHeader
